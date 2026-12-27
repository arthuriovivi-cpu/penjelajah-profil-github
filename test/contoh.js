// Data rekaan untuk tes: bentuknya sama dengan jawaban API GitHub, orangnya tidak ada.

export const NOW = Date.parse("2026-12-27T05:00:00Z");

export const apiUser = (extra = {}) => ({
  login: "SariMelati",
  id: 1234567,
  avatar_url: "https://avatars.githubusercontent.com/u/1234567?v=4",
  html_url: "https://github.com/SariMelati",
  type: "User",
  name: "Sari Melati",
  company: null,
  blog: "",
  location: null,
  bio: null,
  public_repos: 2,
  followers: 0,
  following: 0,
  created_at: "2021-03-15T00:00:00Z",
  ...extra,
});

let nextId = 1;
export const apiRepo = (extra = {}) => {
  const id = extra.id ?? nextId++;
  return {
    id,
    name: `repo-${id}`,
    html_url: `https://github.com/SariMelati/repo-${id}`,
    homepage: null,
    description: null,
    fork: false,
    archived: false,
    language: "JavaScript",
    stargazers_count: 0,
    forks_count: 0,
    created_at: "2026-01-10T03:00:00Z",
    pushed_at: "2026-01-12T03:00:00Z",
    ...extra,
  };
};

/** Repo dalam bentuk ringkas seperti keluaran github.js. */
export const repo = (extra = {}) => {
  const id = extra.id ?? nextId++;
  return {
    id,
    name: `repo-${id}`,
    url: `https://github.com/SariMelati/repo-${id}`,
    homepage: null,
    description: null,
    fork: false,
    archived: false,
    language: "JavaScript",
    stars: 0,
    forks: 0,
    created: "2026-01-10T03:00:00Z",
    pushed: "2026-01-12T03:00:00Z",
    ...extra,
  };
};

export const profile = (repos = [], user = {}) => ({
  user: {
    login: "SariMelati",
    id: 1234567,
    name: "Sari Melati",
    organization: false,
    avatar: "https://avatars.githubusercontent.com/u/1234567?v=4",
    bio: null,
    followers: 0,
    following: 0,
    repoCount: repos.length,
    joined: "2021-03-15T00:00:00Z",
    url: "https://github.com/SariMelati",
    ...user,
  },
  repos,
  complete: true,
  fetchedAt: NOW,
});

/** GitHub tiruan: `answers` memetakan potongan alamat ke jawabannya. Permintaannya dicatat. */
export function fakeFetch(answers) {
  const requests = [];
  const fetch = async (url, { signal } = {}) => {
    requests.push(url);
    signal?.throwIfAborted();
    const [, answer] = Object.entries(answers).find(([part]) => url.includes(part)) ?? [];
    if (answer instanceof Error) throw answer;
    const {
      status = 200,
      headers = {},
      body,
    } = typeof answer === "function" ? answer(url) : answer;
    return new Response(JSON.stringify(body), { status, headers });
  };
  return Object.assign(fetch, { requests });
}

export function fakeStorage(entries = {}, { room = Infinity } = {}) {
  const values = new Map(Object.entries(entries));
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    removeItem: (key) => values.delete(key),
    setItem(key, value) {
      const used = [...values].reduce(
        (sum, [name, text]) => sum + (name === key ? 0 : text.length),
        value.length,
      );
      if (used > room) throw new DOMException("penuh", "QuotaExceededError");
      values.set(key, value);
    },
  };
}
