/**
 * Renders the role-specific topbar (manager / driver / customer).
 * Called early so the layout matches the original Flask base templates.
 *
 * Usage in HTML:
 *   <div id="topbar"></div>
 *   <script src="js/topbar.js"></script>
 *   <script>renderTopbar('manager', 'manager.html');</script>
 */

function renderTopbar(role, currentPath) {
    const session = AUTH.current();
    const name = session ? session.display_name : '';
    const isActive = (p) => currentPath === p ? ' active' : '';

    const LOGOUT_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>';

    let html = '';

    if (role === 'manager') {
        html = `
        <nav class="topbar topbar--manager">
            <div class="topbar-inner">
                <div class="topbar-brand-area">
                    <span class="topbar-brand-icon topbar-brand-icon--manager">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>
                    </span>
                    <span class="topbar-brand-text">Delhivery</span>
                </div>
                <div class="topbar-nav">
                    <a href="manager.html" class="topbar-link${isActive('manager.html')}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>
                        Operations
                    </a>
                    <a href="predict-tool.html" class="topbar-link${isActive('predict-tool.html')}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                        Predict
                    </a>
                    <a href="analytics.html" class="topbar-link${isActive('analytics.html')}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg>
                        Analytics
                    </a>
                </div>
                <div class="topbar-user">
                    <span class="topbar-user-name">${name}</span>
                    <a href="#" class="topbar-logout" onclick="AUTH.logout();return false;">${LOGOUT_SVG} Logout</a>
                </div>
            </div>
        </nav>`;
    } else if (role === 'driver') {
        html = `
        <nav class="topbar topbar--driver">
            <div class="topbar-inner">
                <div class="topbar-brand-area">
                    <span class="topbar-brand-icon topbar-brand-icon--driver">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>
                    </span>
                    <span class="topbar-brand-text">Driver Portal</span>
                </div>
                <div class="topbar-user">
                    <span class="topbar-user-name">${name}</span>
                    <a href="#" class="topbar-logout" onclick="AUTH.logout();return false;">${LOGOUT_SVG} Logout</a>
                </div>
            </div>
        </nav>`;
    } else { // customer
        html = `
        <nav class="topbar topbar--customer">
            <div class="topbar-inner">
                <div class="topbar-brand-area">
                    <span class="topbar-brand-icon topbar-brand-icon--customer">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>
                    </span>
                    <span class="topbar-brand-text">Shipment Tracking</span>
                </div>
                <a href="index.html" class="topbar-link" style="font-size:12px;color:var(--text-muted);">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
                    Home
                </a>
            </div>
        </nav>`;
    }

    document.getElementById('topbar').outerHTML = html;
}
