/**
 * Frontend-only "auth" — replaces Flask session with sessionStorage.
 * USERS dictionary lives in data.js.
 */

const AUTH = {
    SESSION_KEY: 'delhivery_session',

    current() {
        try {
            const raw = sessionStorage.getItem(this.SESSION_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (e) { return null; }
    },

    login(username, password, role) {
        const u = USERS[username];
        if (!u || u.password !== password || u.role !== role) {
            return { ok: false, error: 'Invalid username or password' };
        }
        const session = { role: u.role, username, display_name: u.name };
        sessionStorage.setItem(this.SESSION_KEY, JSON.stringify(session));
        return { ok: true, session };
    },

    logout() {
        sessionStorage.removeItem(this.SESSION_KEY);
        window.location.href = 'index.html';
    },

    require(role) {
        const s = this.current();
        if (!s || s.role !== role) {
            window.location.href = 'login.html?role=' + role;
            return null;
        }
        return s;
    },

    /** Helper: read URL ?role= */
    queryRole() {
        const params = new URLSearchParams(window.location.search);
        return params.get('role') || 'manager';
    },
};
