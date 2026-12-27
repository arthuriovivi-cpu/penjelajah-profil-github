// Mengambil profil dari API publik GitHub tanpa login. Jatahnya 60 permintaan per jam untuk tiap
// alamat IP, jadi jawabannya disimpan dan tidak ada permintaan yang tidak perlu.
// https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api

const API = "https://api.github.com";
const PAGE = 100; // repo per permintaan, paling banyak yang diizinkan GitHub
const MOST_PAGES = 3;
const HOUR = 60 * 60 * 1000;
const FRESH = { profile: HOUR, following: 24 * HOUR };
const LOGIN = /^[a-z\d][a-z\d_-]{0,38}$/i;

export class GitHubError extends Error {
  /** `kind`: "not-found", "limit", "offline", atau "server". */
  constructor(kind, resetAt = null) {
    super(`GitHub: ${kind}`);
    this.name = "GitHubError";
    this.kind = kind;
    this.resetAt = resetAt;
  }
}

/** Menerima yang biasa ditempel orang: @nama, alamat profil, alamat repo. null kalau bukan username. */
export function cleanLogin(text) {
  const [login] = text
    .trim()
    .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\/(?:orgs\/)?/i, "")
    .replace(/^@/, "")
    .split(/[/?#]/);
  return LOGIN.test(login) ? login : null;
}

export function createGitHub({ fetch, store, now = Date.now }) {
  async function ask(path, signal) {
    let response;
    try {
      // Hanya header yang tidak memicu preflight, supaya tidak ada perjalanan tambahan.
      response = await fetch(API + path, {
        signal,
        headers: { Accept: "application/vnd.github+json" },
      });
      if (response.ok) return await response.json();
    } catch (error) {
      if (error.name === "AbortError") throw error;
      throw new GitHubError("offline");
    }
    if (response.status === 404) throw new GitHubError("not-found");
    if (response.status === 403 || response.status === 429) {
      throw new GitHubError("limit", resetTime(response.headers));
    }
    throw new GitHubError("server");
  }

  function resetTime(headers) {
    const wait = Number(headers.get("retry-after"));
    if (wait) return now() + wait * 1000;
    const reset = Number(headers.get("x-ratelimit-reset"));
    return headers.get("x-ratelimit-remaining") === "0" && reset ? reset * 1000 : now() + 60_000;
  }

  async function fetchProfile(login, signal) {
    const path = `/users/${encodeURIComponent(login)}`;
    const page = (number) =>
      ask(`${path}/repos?per_page=${PAGE}&sort=created&direction=desc&page=${number}`, signal);
    const [user, first] = await Promise.all([ask(path, signal), page(1)]);
    const pages = Math.min(MOST_PAGES, Math.ceil(user.public_repos / PAGE));
    const others = [];
    for (let number = 2; number <= pages; number++) others.push(page(number));
    const repos = [first, ...(await Promise.all(others))].flat().map(trimRepo);
    return {
      user: trimUser(user),
      repos,
      complete: repos.length >= user.public_repos,
      fetchedAt: now(),
    };
  }

  /** Salinan yang masih baru dipakai langsung; yang lama jadi cadangan saat GitHub tidak menjawab. */
  async function cached(saved, fresh, load, save) {
    if (saved && now() - saved.fetchedAt < fresh) return { ...saved, stale: false };
    try {
      const value = await load();
      save(value);
      return { ...value, stale: false };
    } catch (error) {
      if (!saved || error.name === "AbortError" || error.kind === "not-found") throw error;
      return { ...saved, stale: true };
    }
  }

  return {
    loadProfile: (login, { signal } = {}) =>
      cached(
        store.profile(login),
        FRESH.profile,
        () => fetchProfile(login, signal),
        store.saveProfile,
      ),

    async loadFollowing(login, { signal } = {}) {
      const { people } = await cached(
        store.following(login),
        FRESH.following,
        async () => {
          const path = `/users/${encodeURIComponent(login)}/following?per_page=${PAGE}`;
          return { people: (await ask(path, signal)).map(trimPerson), fetchedAt: now() };
        },
        (value) => store.saveFollowing(login, value),
      );
      return people;
    },

    /** Akun yang namanya mirip, untuk "mungkin maksudmu". Jatahnya terpisah dari yang 60 itu. */
    async searchPeople(text, { signal } = {}) {
      const { items } = await ask(`/search/users?per_page=5&q=${encodeURIComponent(text)}`, signal);
      return items.map(trimPerson);
    },
  };
}

const trimPerson = (person) => ({
  login: person.login,
  id: person.id,
  avatar: person.avatar_url,
  organization: person.type === "Organization",
});

const trimUser = (user) => ({
  ...trimPerson(user),
  name: user.name,
  bio: user.bio,
  company: user.company,
  location: user.location,
  blog: user.blog,
  followers: user.followers,
  following: user.following,
  repoCount: user.public_repos,
  joined: user.created_at,
  url: user.html_url,
});

const trimRepo = (repo) => ({
  id: repo.id,
  name: repo.name,
  url: repo.html_url,
  homepage: repo.homepage,
  description: repo.description,
  fork: repo.fork,
  archived: repo.archived,
  language: repo.language,
  stars: repo.stargazers_count,
  forks: repo.forks_count,
  created: repo.created_at,
  pushed: repo.pushed_at ?? repo.created_at,
});
