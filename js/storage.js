// Simpanan di browser untuk profil yang pernah diputar. Semua fungsinya tetap jalan walau
// penyimpanan browsernya mati, penuh, atau isinya rusak.

const PREFIX = "alur:";
const SHELF = `${PREFIX}rak`;
const MOST = 40; // profil yang disimpan, sisanya dibuang mulai dari yang paling lama tidak diputar

const profileKey = (login) => `${PREFIX}profil:${login.toLowerCase()}`;
const followingKey = (login) => `${PREFIX}diikuti:${login.toLowerCase()}`;

function createMemory() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

export function createStore(storage) {
  const box = storage ?? createMemory();

  function read(key) {
    try {
      return JSON.parse(box.getItem(key));
    } catch {
      return null;
    }
  }

  function put(key, value) {
    try {
      box.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function drop(login) {
    try {
      box.removeItem(profileKey(login));
      box.removeItem(followingKey(login));
    } catch {
      // Tidak bisa dihapus, dibiarkan saja.
    }
  }

  const recent = () => {
    const spines = read(SHELF);
    return Array.isArray(spines) ? spines.filter((spine) => typeof spine?.login === "string") : [];
  };

  /** Kalau tempatnya penuh, profil yang paling lama tidak diputar dibuang satu per satu. */
  function save(key, value) {
    const spines = recent();
    while (!put(key, value)) {
      const oldest = spines.pop();
      if (!oldest) return;
      drop(oldest.login);
      put(SHELF, spines);
    }
  }

  function forget(login) {
    drop(login);
    put(
      SHELF,
      recent().filter((spine) => spine.login !== login),
    );
  }

  return {
    recent,
    forget,
    profile: (login) => read(profileKey(login)),
    saveProfile: (profile) => save(profileKey(profile.user.login), profile),
    following: (login) => read(followingKey(login)),
    saveFollowing: (login, people) => save(followingKey(login), people),

    /** Menaruh punggung piringan ini paling depan di rak. */
    remember(spine) {
      const spines = [spine, ...recent().filter(({ login }) => login !== spine.login)];
      for (const { login } of spines.splice(MOST)) drop(login);
      save(SHELF, spines);
    },
  };
}
