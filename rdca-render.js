/* ============================================================================
   RDCA SportsWeb One — render helpers  (shared/rdca-render.js)
   Turns the data in the data files (playhq.js, site-data.js) into on-system markup (reusing _shared.css
   + _pages.css classes). Pages call RDCA.render.X("#mount"). Logic lives here;
   DATA lives in the data files; PAGES stay thin. This is the "edit data in one
   place → site updates" demonstration.
   ========================================================================== */
(function () {
  window.RDCA = window.RDCA || {};
  var D = function () { return window.RDCA_DATA || {}; };
  var P = function () { return window.RDCA_PLAYHQ || {}; };

  // Content-governance pills ("Needs RDCA review" / "Sample") are OFF for the
  // public build. Set window.RDCA_SHOW_FLAGS = true (before this script loads)
  // to show them again for internal QA. The underlying flags stay in the data.
  if (typeof window.RDCA_SHOW_FLAGS !== "boolean") window.RDCA_SHOW_FLAGS = false;

  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"]/g, function(c){
    return ({ "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;" })[c]; }); }
  function el(sel){ return typeof sel === "string" ? document.querySelector(sel) : sel; }
  function set(sel, html){ var n = el(sel); if (n) n.innerHTML = html; }

  function flag(item){
    if (!window.RDCA_SHOW_FLAGS) return "";
    if (item && item.needsReview) return ' <span class="flag flag-review"><i class="ti ti-alert-triangle"></i> Needs RDCA review</span>';
    if (item && item.sample)      return ' <span class="flag flag-mock"><i class="ti ti-flask"></i> Sample</span>';
    return "";
  }
  function initials(name){ return String(name||"").split(/\s+/).map(function(w){return w[0];}).join("").slice(0,3).toUpperCase(); }

  var R = {
    // ---- club directory ----
    clubs: function (sel) {
      var d = D(); var clubs = d.clubs || [];
      function slugDiv(g){ return (g||"other").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""); }
      function clubMono(n){ var b=(n||"").replace(/\s*CC$/i,"").trim().split(/\s+/).filter(Boolean); return (b.length>=2 ? b.map(function(w){return w[0];}).join("") : (b[0]||"")).slice(0,3).toUpperCase(); }
      var order=[], groups={};
      // RDCA (meeting 2026-09): list alphabetically, do not break into divisions
      var _sorted = clubs.slice().sort(function(a,b){ return (a.name||"").localeCompare(b.name||""); });
      order.push("All Clubs"); groups["All Clubs"] = _sorted;
      var navy = "linear-gradient(135deg,var(--navy),var(--navy3))";
      function card(c){
        var grad = (c.colors && c.colors.length>=2) ? ("linear-gradient(135deg,"+c.colors[0]+","+c.colors[1]+")") : navy;
        var band = c.logo
          ? '<img src="' + esc(c.logo) + '" alt="' + esc(c.name) + '">'
          : '<span class="club-mono" style="color:' + ((c.colors && c.colors[1]) || '#0d1f3c') + '">' + esc(clubMono(c.name)) + '</span>';
        var href = c.key ? ('/club?club=' + encodeURIComponent(c.key)) : '#';
        return '<a class="club-card" href="' + href + '">' +
                 '<div class="club-band" style="background:' + grad + '">' + band + '</div>' +
                 '<div class="club-body">' +
                   '<div class="club-name">' + esc(c.name) + '</div>' +
                 '</div></a>';
      }
      var tabs='', panes='';
      order.forEach(function(g,idx){
        var sl=slugDiv(g); var act = idx===0 ? ' active' : '';
        tabs += '<button class="folder-tab' + act + '" type="button" data-fld="' + sl + '">' + esc(g) +
                '<span class="ft-n">' + groups[g].length + '</span></button>';
        var cards = groups[g].map(card).join("");
        panes += '<div class="folder-pane' + act + '" id="fld-' + sl + '"><div class="club-grid">' + cards + '</div></div>';
      });
      set(sel, '<div class="folder"><div class="folder-tabs" role="tablist">' + tabs + '</div>' +
               '<div class="folder-body">' + panes + '</div></div>');
    },

    // ---- sponsors grid (branded cards, mirrors the homepage treatment) ----
    sponsors: function (sel) {
      var modes = {
        invert: function (l, n) { return '<img src="' + esc(l) + '" alt="' + esc(n) + '" style="height:44px;max-width:160px;object-fit:contain;filter:brightness(0) invert(1);margin-bottom:12px">'; },
        chip:   function (l, n) { return '<div style="background:#fff;border-radius:8px;padding:6px 11px;display:inline-flex;align-items:center;margin-bottom:12px"><img src="' + esc(l) + '" alt="' + esc(n) + '" style="height:34px;max-width:140px;object-fit:contain"></div>'; },
        bare:   function (l, n) { return '<img src="' + esc(l) + '" alt="' + esc(n) + '" style="height:44px;max-width:160px;object-fit:contain;border-radius:6px;margin-bottom:12px">'; }
      };
      var html = (D().sponsors || []).map(function (s) {
        var grad = (s.grad && s.grad.length === 2)
          ? ("linear-gradient(135deg," + s.grad[0] + "," + s.grad[1] + ")")
          : "linear-gradient(135deg,var(--navy),var(--navy3))";
        var logo = s.logo ? (modes[s.logoMode] || modes.bare)(s.logo, s.name) : "";
        return '<a class="sp-card" href="' + esc(s.url) + '" target="_blank" rel="noopener" style="background:' + grad + '">' +
                 '<div class="sp-body">' +
                   '<div class="sp-tier">' + esc(s.tier) + '</div>' +
                   logo +
                   '<div class="sp-name">' + esc(s.name) + flag(s) + '</div>' +
                   (s.blurb ? '<div class="sp-blurb">' + esc(s.blurb) + '</div>' : '') +
                   '<div class="sp-cta"><i class="ti ti-external-link"></i> ' + esc(s.cta || "Visit Website") + '</div>' +
                 '</div></a>';
      }).join("");
      set(sel, html);
    },

    // ---- documents / downloads ----
    documents: function (sel) {
      var docs = (D().documents || []).filter(function (d) {
        // Code of Conduct documents temporarily hidden sitewide (Carson, Nov 2026).
        return !/code of conduct/i.test(d.title || "");
      });
      function row(doc){
        var ic = doc.icon || "ti-file-text";
        var act = doc.type === "pdf" ? "ti-download" : "ti-external-link";
        return '<a class="doc-item" href="' + esc(doc.url) + '"' + (doc.url !== "#" ? ' target="_blank" rel="noopener"' : '') + '>' +
                 '<div class="doc-ic"><i class="ti ' + ic + '"></i></div>' +
                 '<div><div class="doc-tt">' + esc(doc.title) + flag(doc) + '</div>' +
                 '<div class="doc-mt">' + (doc.type === "pdf" ? "Download (PDF)" : "View") + '</div></div>' +
                 '<i class="ti ' + act + '"></i></a>';
      }
      // Grade sections + a General ("Association / All Grades") section for docs
      // that apply to everyone. A document's section comes from its `sec` field
      // (junior|senior|womens|veteran|general, or an array of these); anything
      // untagged falls into General. Deduped by URL PER SECTION, so a shared doc
      // can appear in more than one tab (list its sections) while never showing
      // twice within the same tab.
      var SECTIONS = [
        { key: "junior",  label: "Juniors" },
        { key: "senior",  label: "Seniors" },
        { key: "womens",  label: "Women's" },
        { key: "veteran", label: "Veterans" },
        { key: "general", label: "Association / All Grades" }
      ];
      var bySec = { junior: [], senior: [], womens: [], veteran: [], general: [] };
      var seenBy = { junior: {}, senior: {}, womens: {}, veteran: {}, general: {} };
      docs.forEach(function (dc) {
        var u = dc.url || dc.title;
        var secs = Array.isArray(dc.sec) ? dc.sec : [dc.sec];
        secs.forEach(function (s) {
          var b = bySec[s] ? s : "general";
          if (seenBy[b][u]) return; seenBy[b][u] = 1;
          bySec[b].push(dc);
        });
      });
      var tabs = '', panes = '', firstActive = true;
      SECTIONS.forEach(function (s) {
        var list = bySec[s.key] || []; if (!list.length) return;
        var act = firstActive ? ' active' : ''; firstActive = false;
        tabs += '<button class="folder-tab' + act + '" type="button" data-fld="' + s.key + '">' + esc(s.label) + '<span class="ft-n">' + list.length + '</span></button>';
        panes += '<div class="folder-pane' + act + '" id="fld-' + s.key + '"><div class="doc-list">' + list.map(row).join("") + '</div></div>';
      });
      var searchBar = '<div class="doc-search"><i class="ti ti-search"></i>'
        + '<input type="search" id="doc-q" placeholder="Search documents\u2026" aria-label="Search documents">'
        + '<button type="button" class="doc-clear" hidden aria-label="Clear">&times;</button></div>'
        + '<p class="doc-count" id="doc-count" hidden></p>';
      set(sel, searchBar + '<div class="folder"><div class="folder-tabs" role="tablist">' + tabs + '</div><div class="folder-body">' + panes + '</div></div>');
    },

    // ---- committees / board ----
    committees: function (sel) {
      var c = D().committees || {}; var groups = c.groups || [];
      var html = groups.map(function (g) {
        var members = (g.members || []).map(function (m) {
          var av = m.photo
            ? '<div class="board-av"><img src="' + esc(m.photo) + '" alt="' + esc(m.name) + '" loading="lazy"></div>'
            : '<div class="board-av board-av-init">' + esc(initials(m.name)) + '</div>';
          var c2 = '';
          if (m.phone) c2 += '<a class="bc-link" href="tel:' + esc(m.phone.replace(/\s+/g, '')) + '"><span class="bc-ic"><i class="ti ti-phone"></i></span><span class="bc-val">' + esc(m.phone) + '</span></a>';
          if (m.email) c2 += '<a class="bc-link" href="mailto:' + esc(m.email) + '"><span class="bc-ic"><i class="ti ti-mail"></i></span><span class="bc-val">' + esc(m.email) + '</span></a>';
          return '<div class="board-card">' + av +
                   '<div class="board-name">' + esc(m.name) + flag(m) + '</div>' +
                   '<div class="board-role">' + esc(m.role || "") + '</div>' +
                   (m.org ? '<div class="board-org">' + (m.orgUrl ? '<a href="' + esc(m.orgUrl) + '" target="_blank" rel="noopener">' + esc(m.org) + '</a>' : esc(m.org)) + '</div>' : '') +
                   (c2 ? '<div class="board-contact">' + c2 + '</div>' : '') +
                   (m.note ? '<div class="board-note">' + esc(m.note) + '</div>' : '') +
                 '</div>';
        }).join("");
        var gid = (g.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
        return '<div class="section-block" id="' + gid + '"><div class="block-hed">' + esc(g.name) + flag(g) + '</div>' +
               (g.note ? '<div class="block-sub">' + esc(g.note) + '</div>' : '') +
               (members ? '<div class="board-grid">' + members + '</div>' : '') +
               '</div>';
      }).join("");
      set(sel, html);
    },

    // ---- news ----
    // Each card leads with a thumbnail of the related article image. When no
    // image is supplied it falls back to a high-contrast white-on-navy icon
    // chosen from the article category.
    news: function (sel) {
      var catIcon = {
        "Association":"ti-flag", "Representative":"ti-shield-half-filled",
        "Umpires":"UMP", "Finals":"ti-trophy", "Juniors":"ti-friends",
        "Women's":"ti-cricket", "Seniors":"ti-trophy", "Veterans":"ti-medal"
      };
      var html = (D().news || []).map(function (n) {
        var ext = /^https?:/i.test(n.url || "");
        var href = n.slug ? ("/article?slug=" + encodeURIComponent(n.slug)) : esc(n.url);
        var attrs = ext ? ' target="_blank" rel="noopener"' : '';
        var media = n.image
          ? '<div class="news-card-img" style="background-image:url(\'' + esc(n.image) + '\')"></div>'
          : '<div class="news-card-img news-card-ph">' + (catIcon[n.cat] === "UMP" ? '<i class="ump-ico"></i>' : '<i class="ti ' + (catIcon[n.cat] || "ti-news") + '"></i>') + '</div>';
        return '<a class="news-card" href="' + href + '"' + attrs + '>' + media +
                 '<div class="news-card-bd">' +
                   '<span class="news-card-cat">' + esc(n.cat) + ' &middot; ' + esc(n.date) + (ext ? ' &middot; <i class="ti ti-brand-facebook"></i> Facebook' : '') + '</span>' +
                   '<h3 class="news-card-tt">' + esc(n.title) + flag(n) + '</h3>' +
                   '<p class="news-card-ex">' + esc(n.excerpt) + '</p>' +
                   '<span class="news-card-link">Read more <i class="ti ti-arrow-right"></i></span>' +
                 '</div></a>';
      }).join("");
      set(sel, html);
    },

    // ---- featured latest article (hero card at top of news page) ----
    newsFeatured: function (sel) {
      var list = D().news || [];
      if (!list.length) { set(sel, ""); return; }
      var n = list[0];
      var catIcon = { "Association":"ti-flag","Representative":"ti-shield-half-filled","Umpires":"UMP","Finals":"ti-trophy","Juniors":"ti-friends","Women's":"ti-cricket","Seniors":"ti-trophy","Veterans":"ti-medal" };
      var img = n.image;
      if (!img && n.slug) { var art = (D().articles || []).filter(function (a) { return a.slug === n.slug; })[0]; if (art && art.image) img = art.image; }
      var href = n.slug ? ("/article?slug=" + encodeURIComponent(n.slug)) : esc(n.url);
      var media = img
        ? '<div class="news-feat-media"><img src="' + esc(img) + '" alt="' + esc(n.title) + '"></div>'
        : '<div class="news-feat-media is-ic">' + (catIcon[n.cat] === "UMP" ? '<i class="ump-ico"></i>' : '<i class="ti ' + (catIcon[n.cat] || "ti-news") + '"></i>') + '</div>';
      set(sel,
        '<a class="news-feat" href="' + href + '">' +
          media +
          '<div class="news-feat-body">' +
            '<span class="news-feat-tag"><i class="ti ti-star-filled"></i> Latest article</span>' +
            '<div class="news-feat-cat">' + esc(n.cat) + ' &middot; ' + esc(n.date) + '</div>' +
            '<h2 class="news-feat-title">' + esc(n.title) + '</h2>' +
            '<p class="news-feat-ex">' + esc(n.excerpt) + '</p>' +
            '<span class="news-feat-link">Read article <i class="ti ti-arrow-right"></i></span>' +
          '</div>' +
        '</a>');
    },

    // ---- Archived posts migrated from the old RDCA site ----
    archivedPosts: function (sel) {
      var list = D().archivedPosts || [];
      if (!list.length) { set(sel, ""); return; }
      var rows = list.map(function (a, i) {
        var id = "ap-" + i;
        return '<article class="ap-item">' +
          '<button class="ap-head" data-bio="' + id + '">' +
            '<span class="ap-date">' + esc(a.date || "") + '</span>' +
            '<span class="ap-title">' + esc(a.title) + (a.imageOnly ? ' <span class="ap-tag">image only</span>' : '') + '</span>' +
            '<i class="ti ti-chevron-down"></i>' +
          '</button>' +
          '<div class="ap-body hof-bio" id="' + id + '"><div class="ap-in">' +
            (a.author ? '<p class="ap-by">By ' + esc(a.author) + '</p>' : '') + a.body +
            '<p class="ap-src"><a href="' + esc(a.source) + '" target="_blank" rel="noopener">Original post <i class="ti ti-external-link"></i></a></p>' +
          '</div></div></article>';
      }).join("");
      set(sel, '<p class="block-sub">' + list.length + ' posts archived from the previous RDCA website (2020). ' +
        list.filter(function (x) { return x.imageOnly; }).length + ' were published as images only.</p>' +
        '<div class="ap-list">' + rows + '</div>');
    },

    // ---- news archive (compact list of older items) ----
    newsArchive: function (sel) {
      var html = (D().newsArchive || []).map(function (n) {
        return '<a class="doc-item" href="' + esc(n.url) + '"' + (n.url !== "#" ? ' target="_blank" rel="noopener"' : '') + '>' +
                 '<div class="doc-ic"><i class="ti ti-news"></i></div>' +
                 '<div><div class="doc-tt">' + esc(n.title) + flag(n) + '</div>' +
                 '<div class="doc-mt">' + esc(n.cat) + ' &middot; ' + esc(n.date) + '</div></div>' +
                 '<i class="ti ti-external-link" style="margin-left:auto;color:var(--muted)"></i></a>';
      }).join("");
      set(sel, html);
    },

    // ---- Umpiring video resources (MCC Laws of Cricket explainers) ----
    umpireVideos: function (sel) {
      var v = ((D().umpires || {}).videos) || {};
      var items = v.items || [];
      if (!items.length) { set(sel, ""); return; }
      var cards = items.map(function (it) {
        return '<div class="uv-card">' +
          '<div class="uv-frame"><iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/' + esc(it.id) +
          '" title="' + esc(it.title) + '" allow="accelerometer; clipboard-write; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>' +
          '<div class="uv-tx"><b>' + esc(it.title) + '</b><span>' + esc(it.channel || "") + '</span></div></div>';
      }).join("");
      set(sel, (v.note ? '<p class="block-sub">' + esc(v.note) + '</p>' : '') +
        '<div class="uv-grid">' + cards + '</div>');
    },

    // ---- Events calendar: month grid built from the events data ----
    eventsCalendar: function (sel) {
      var evs = (D().events || []).slice();
      if (!evs.length) { set(sel, '<p class="muted">No events listed.</p>'); return; }
      var MON = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
      // group by month label, preserving the order given
      var order = [], groups = {};
      evs.forEach(function (e) {
        var m = (e.month || "").toUpperCase();
        if (!groups[m]) { groups[m] = []; order.push(m); }
        groups[m].push(e);
      });
      var html = order.map(function (m) {
        var rows = groups[m].map(function (e) {
          var href = e.slug ? "/event?event=" + encodeURIComponent(e.slug) : null;
          var inner =
            '<span class="ec-day"><b>' + esc(e.day || "") + '</b><i>' + esc(m) + '</i></span>' +
            '<span class="ec-body"><b>' + esc(e.title || "") + '</b>' +
              '<span class="ec-meta">' + esc(e.dateLabel || "") + (e.time ? ' &middot; ' + esc(e.time) : '') + '</span>' +
              (e.venue ? '<span class="ec-meta"><i class="ti ti-map-pin"></i> ' + esc(e.venue) + '</span>' : '') +
            '</span>' +
            (e.category ? '<span class="ec-cat">' + esc(e.category) + '</span>' : '') + flag(e);
          return href ? '<a class="ec-row" href="' + href + '">' + inner + '</a>'
                      : '<div class="ec-row">' + inner + '</div>';
        }).join("");
        return '<div class="ec-month"><div class="ec-mhd">' + esc(m) + '</div>' + rows + '</div>';
      }).join("");
      set(sel, '<div class="ec">' + html + '</div>');
    },

    // ---- Policy pages (restored from the old RDCA site) ----
    policy: function (sel, key) {
      var pol = (D().policies || {})[key];
      if (!pol) { set(sel, '<p class="muted">Policy not found.</p>'); return; }
      if (pol.columns) {
        var head = '<tr>' + pol.columns.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join("") + '</tr>';
        var rows = (pol.rows || []).map(function (r) {
          return '<tr>' + pol.columns.map(function (c) { return '<td>' + esc(r[c] || "") + '</td>'; }).join("") + '</tr>';
        }).join("");
        set(sel, (pol.note ? '<div class="callout callout-blue"><i class="ti ti-info-circle"></i><div>' + esc(pol.note) + '</div></div>' : '') +
          (rows ? '<div class="tw"><table class="honours-table"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' : ''));
        return;
      }
      set(sel, '<article class="plain-page"><div class="pp-body">' + pol.body + '</div></article>');
    },

    // ---- honours table ----
    honours: function (sel) {
      var h = D().honours || {}; var rows = (h.premierships || []).map(function (r) {
        return '<tr><td>' + esc(r.season) + '</td><td>' + esc(r.grade) + '</td><td>' + esc(r.club) + flag(r) + '</td></tr>';
      }).join("");
      set(sel, '<table class="honours-table"><thead><tr><th>Season</th><th>Grade</th><th>Premier</th></tr></thead><tbody>' + rows + '</tbody></table>');
    },

    // ---- life members table ----
    lifeMembers: function (sel) {
      var h = D().honours || {};
      // merge the database set with any hand-added members (e.g. seasons newer than the export)
      var dbl = (h.db && h.db.lifeMembers) || [], manual = h.lifeMembers || [];
      var seen = {}, list = [];
      dbl.concat(manual).forEach(function (m) {
        var k = (m.name || "").toLowerCase().replace(/[^a-z]/g, "") + "|" + (m.season || "");
        if (seen[k]) return;
        seen[k] = 1; list.push(m);
      });
      list.sort(function (a, b) { return String(b.season || "").localeCompare(String(a.season || "")); });
      var rows = list.map(function (m, i) {
        var id = "lm-" + i;
        var nm = '<button class="hof-name' + (m.bio ? '' : ' pending') + '" data-bio="' + id + '">' + esc(m.name) + '</button>';
        var body = m.bio ? '<div class="lm-bio">' + m.bio + '</div>'
                         : '<p class="hof-pending"><i class="ti ti-file-text"></i> Write-up to be provided by the RDCA.</p>';
        if (m.photo) body = '<p class="lm-photo-note"><i class="ti ti-photo"></i> Photograph on file: <code>' + esc(m.photo) + '</code> &mdash; image not yet supplied.</p>' + body;
        if (m.doc) body += '<p><a class="btn btn-sm" href="' + esc(m.doc) + '" target="_blank" rel="noopener"><i class="ti ti-download"></i> Certificate</a></p>';
        return '<tr><td>' + esc(m.season) + '</td><td>' + nm + flag(m) + '</td><td>' + esc(m.assoc || "RDCA") + '</td></tr>' +
               '<tr class="hof-bio" id="' + id + '"><td colspan="3"><div class="hof-bio-in"><h4>' + esc(m.name) +
               ' <span class="hof-yr">' + esc(m.season) + '</span></h4>' + body + '</div></td></tr>';
      }).join("");
      set(sel, '<table class="honours-table hof-table"><thead><tr><th style="width:110px">Season</th><th>Life Member</th><th style="width:110px">Association</th></tr></thead><tbody>' + rows + '</tbody></table>');
    },

    // ---- Board of Management history (from the honours database) ----
    boardHistory: function (sel) {
      var db = (D().honours || {}).db || {};
      var ex = (db.boardHistory || []).filter(function (e) { return e.President || e.Secretary || e.Treasurer; });
      if (!ex.length) { set(sel, ""); return; }
      var ROLES = ["President", "Vice President", "Vice President 2", "Secretary", "Treasurer", "Records", "Operations"];
      var used = ROLES.filter(function (r) { return ex.some(function (e) { return e[r]; }); });
      var head = '<tr><th>Season</th>' + used.map(function (r) { return '<th>' + esc(r) + '</th>'; }).join("") + '</tr>';
      var body = ex.map(function (e) {
        return '<tr><td class="aw-s">' + esc(e.season) + '</td>' + used.map(function (r) {
          return '<td>' + (e[r] ? esc(e[r]) : '<span class="aw-n">&mdash;</span>') + '</td>';
        }).join("") + '</tr>';
      }).join("");
      set(sel, '<p class="block-sub">' + ex.length + ' seasons of RDCA Board of Management records.</p>' +
        '<div class="tw"><table class="honours-table aw-table"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>');
    },

    repSelection: function (sel) {
      var d = D().repSelection || {};
      set(sel,
        '<article class="plain-page">' +
          (d.updated ? '<p class="pp-date"><i class="ti ti-calendar"></i> Updated ' + esc(d.updated) + '</p>' : '') +
          '<div class="pp-body">' + (d.body || '<p>No content yet.</p>') + '</div>' +
        '</article>');
    },

    // ---- RDCA Cricket Show on Radio Eastern 98.1 ----
    radioShow: function (sel) {
      var r = D().radioShow;
      if (!r) { set(sel, ""); return; }
      var cards = (r.ways || []).map(function (w) {
        var inner =
          '<div class="rs-ic"><i class="ti ' + esc(w.icon || "ti-radio") + '"></i></div>' +
          '<div class="rs-tx"><h4>' + esc(w.label) + flag(w) + '</h4><p>' + esc(w.detail || "") + '</p></div>' +
          (w.url ? '<span class="rs-go"><i class="ti ti-arrow-right"></i></span>' : '');
        return w.url
          ? '<a class="rs-card" href="' + esc(w.url) + '" target="_blank" rel="noopener">' + inner + '</a>'
          : '<div class="rs-card rs-static">' + inner + '</div>';
      }).join("");
      set(sel,
        '<div class="rs-wrap"><div class="rs-hd">' +
          '<div class="rs-badge"><i class="ti ti-broadcast"></i> ' + esc(r.station || "") + '</div>' +
          '<h3>' + esc(r.title || "") + '</h3>' +
          '<p>' + esc(r.blurb || "") + '</p>' +
        '</div><div class="rs-grid">' + cards + '</div>' +
        (r.note ? '<p class="rs-note"><i class="ti ti-info-circle"></i> ' + esc(r.note) + '</p>' : '') +
        '</div>');
    },

    // ---- Averages: premier grades + lower grades ----
    averages: function (sel) {
      var h = D().honours || {};
      var pa = h.premierAverages, lg = h.lowerGradeAverages;
      var tabs = [], panes = [], n = 0;
      function tab(id, label, count, html) {
        tabs.push('<button class="hof-tab' + (n === 0 ? ' active' : '') + '" data-hof="' + id + '">' + esc(label) + ' <em>' + count + '</em></button>');
        panes.push('<div class="hof-pane' + (n === 0 ? ' active' : '') + '" id="' + id + '">' + html + '</div>');
        n++;
      }
      if (pa && pa.seasons && pa.seasons.length) {
        var gs = pa.grades || [];
        var head = '<tr><th>Season</th>' + gs.map(function (g) { return '<th>' + esc(g) + '</th>'; }).join("") + '</tr>';
        var body = pa.seasons.slice().reverse().map(function (r) {
          var by = {}; (r.winners || []).forEach(function (w) { by[w.grade] = w.winner; });
          return '<tr><td class="aw-s">' + esc(r.season) + '</td>' + gs.map(function (g) {
            return '<td>' + (by[g] ? esc(by[g]) : '<span class="aw-n">&mdash;</span>') + '</td>';
          }).join("") + '</tr>';
        }).join("");
        tab("av-premier", "Premier Grades", pa.seasons.length,
          '<div class="tw"><table class="honours-table aw-table"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>');
      }
      (lg && lg.sheets ? lg.sheets : []).forEach(function (sh, si) {
        var cnt = 0, inner = "";
        (sh.blocks || []).forEach(function (b) {
          cnt += (b.entries || []).length;
          inner += '<div class="av-blk"><h4>' + esc(b.grade) + ' &middot; <span>' + esc(b.discipline) + '</span></h4>' +
            '<div class="tw"><table class="honours-table aw-table"><thead><tr><th style="width:96px">Season</th><th>Player</th><th>Club</th><th style="width:92px">Average</th></tr></thead><tbody>' +
            (b.entries || []).slice().reverse().map(function (e) {
              return '<tr><td class="aw-s">' + esc(e.season) + '</td><td>' + esc(e.name) + '</td><td>' + esc(e.club) + '</td><td>' + esc(e.average) + '</td></tr>';
            }).join("") + '</tbody></table></div></div>';
        });
        if (cnt) tab("av-lg-" + si, sh.sheet, cnt, inner);
      });
      if (!n) { set(sel, '<p class="muted">No averages recorded yet.</p>'); return; }
      set(sel, '<div class="hof-tabs">' + tabs.join("") + '</div>' + panes.join(""));
    },

    // ---- Season awards: tabbed categories from RDCA's awards workbook ----
    awards: function (sel) {
      var h = D().honours || {}, aw = h.awards || {};
      var ORDER = [
        ["bestAndFairest","Best & Fairest"], ["allRounder","All Rounder"],
        ["clubChampionship","Club Championship"], ["bestAdministered","Best Administered Club"],
        ["umpireOfYear","Umpire of the Year"], ["spiritOfCricket","Spirit of Cricket"],
        ["bestUnder18","Best Under 18"], ["juniorBestPlayer","Junior Best Player"],
        ["juniorVolunteer","Junior Volunteer"]
      ];
      function gridTable(o) {
        var gs = o.grades || [], meds = o.medals || [];
        var head = '<tr><th>Season</th>' + gs.map(function (g, i) {
          return '<th>' + esc(g) + (meds[i] ? '<span class="aw-med">' + esc(meds[i]) + '</span>' : '') + '</th>';
        }).join("") + '</tr>';
        var body = (o.seasons || []).slice().reverse().map(function (r) {
          var by = {}; (r.winners || []).forEach(function (w) { by[w.grade] = w.winner || w.club; });
          return '<tr><td class="aw-s">' + esc(r.season) + '</td>' + gs.map(function (g) {
            return '<td>' + (by[g] ? esc(by[g]) : '<span class="aw-n">&mdash;</span>') + '</td>';
          }).join("") + '</tr>';
        }).join("");
        return '<div class="tw"><table class="honours-table aw-table"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
      }
      function listTable(o) {
        var body = (o.items || []).slice().reverse().map(function (r) {
          return '<tr><td class="aw-s">' + esc(r.season) + '</td><td>' + esc(r.winner) + '</td></tr>';
        }).join("");
        return '<div class="tw"><table class="honours-table aw-table"><thead><tr><th style="width:110px">Season</th><th>Winner</th></tr></thead><tbody>' + body + '</tbody></table></div>';
      }
      var tabs = [], panes = [];
      ORDER.forEach(function (pair, i) {
        var o = aw[pair[0]]; if (!o) return;
        var n = (o.seasons || o.items || []).length;
        var id = "aw-" + pair[0];
        tabs.push('<button class="hof-tab' + (tabs.length === 0 ? ' active' : '') + '" data-hof="' + id + '">' + esc(pair[1]) + ' <em>' + n + '</em></button>');
        panes.push('<div class="hof-pane' + (panes.length === 0 ? ' active' : '') + '" id="' + id + '">' +
          (o.note ? '<p class="block-sub aw-note">' + esc(o.note) + '</p>' : '') +
          (o.seasons ? gridTable(o) : listTable(o)) + '</div>');
      });
      set(sel, '<div class="hof-tabs">' + tabs.join("") + '</div>' + panes.join(""));
    },

    // ---- Lower-grade senior premiers ----
    lowerGradePremiers: function (sel) {
      var lg = (D().honours || {}).lowerGradePremiers;
      if (!lg || !lg.blocks) { set(sel, ""); return; }
      var tabs = [], panes = [];
      lg.blocks.forEach(function (b, i) {
        var d = b.data || {}, gs = d.grades || [], id = "lg-" + i;
        var head = '<tr><th>Season</th>' + gs.map(function (g) {
          var sh = (d.shields || {});
          var lbl = "";
          Object.keys(sh).forEach(function (k) { if (d.grades[Object.keys(sh).indexOf(k)] === g) lbl = sh[k]; });
          return '<th>' + esc(g) + (lbl ? '<span class="aw-med">' + esc(lbl) + '</span>' : '') + '</th>';
        }).join("") + '</tr>';
        var body = (d.seasons || []).slice().reverse().map(function (r) {
          var by = {}; (r.winners || []).forEach(function (w) { by[w.grade] = w.club; });
          return '<tr><td class="aw-s">' + esc(r.season) + '</td>' + gs.map(function (g) {
            return '<td>' + (by[g] ? esc(by[g]) : '<span class="aw-n">&mdash;</span>') + '</td>';
          }).join("") + '</tr>';
        }).join("");
        tabs.push('<button class="hof-tab' + (i === 0 ? ' active' : '') + '" data-hof="' + id + '">' + esc(b.name) + ' <em>' + (d.seasons || []).length + '</em></button>');
        panes.push('<div class="hof-pane' + (i === 0 ? ' active' : '') + '" id="' + id + '"><div class="tw">' +
          '<table class="honours-table aw-table"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div></div>');
      });
      set(sel, '<div class="hof-tabs">' + tabs.join("") + '</div>' + panes.join(""));
    },

    // ---- Hall of Fame: Legends + Members tabs, click a name for the write-up ----
    hallOfFame: function (sel) {
      var hof = (D().honours && D().honours.hallOfFame) || { legends: [], members: [] };
      function list(arr, key) {
        if (!arr.length) return '<p class="muted">No entries yet.</p>';
        var rows = arr.map(function (m, i) {
          var id = "hof-" + key + "-" + i;
          var extra = (m.honours ? ' <span class="hof-post">' + esc(m.honours) + '</span>' : '') +
                      (m.deceased ? ' <span class="hof-dec" title="Deceased">&#10022;</span>' : '');
          var body = m.bio
            ? '<p>' + esc(m.bio) + '</p>' +
              (m.bioSource ? '<p><a class="btn btn-sm" href="' + esc(m.bioSource) + '" target="_blank" rel="noopener"><i class="ti ti-file-text"></i> Induction program</a></p>' : '')
            : '<p class="hof-pending"><i class="ti ti-file-text"></i> Write-up to be provided by the RDCA.</p>';
          return '<tr><td class="hof-y">' + esc(m.year) + '</td>' +
                 '<td><button class="hof-name' + (m.bio ? '' : ' pending') + '" data-bio="' + id + '">' + esc(m.name) + '</button>' + extra + '</td></tr>' +
                 '<tr class="hof-bio" id="' + id + '"><td colspan="2"><div class="hof-bio-in"><h4>' + esc(m.formal || m.name) +
                 ' <span class="hof-yr">Inducted ' + esc(m.year) + '</span></h4>' + body + '</div></td></tr>';
        }).join("");
        return '<table class="honours-table hof-table"><thead><tr><th style="width:82px">Year</th><th>Name</th></tr></thead><tbody>' + rows + '</tbody></table>';
      }
      var html =
        '<div class="hof-tabs" role="tablist">' +
          '<button class="hof-tab active" data-hof="hof-legends">Legends <em>' + hof.legends.length + '</em></button>' +
          '<button class="hof-tab" data-hof="hof-members">Members <em>' + hof.members.length + '</em></button>' +
        '</div>' +
        '<div class="hof-pane active" id="hof-legends">' + list(hof.legends, "l") + '</div>' +
        '<div class="hof-pane" id="hof-members">' + list(hof.members, "m") + '</div>' +
        (hof.note ? '<p class="muted hof-note">' + esc(hof.note) + '</p>' : '');
      set(sel, html);
    },

    // ---- YVCA historical records (content pending) ----
    yvca: function (sel) {
      var y = (D().honours && D().honours.yvca) || {};
      if (!y.items || !y.items.length) {
        set(sel, '<div class="yvca-empty"><i class="ti ti-history"></i>' +
          '<h4>Yarra Valley Cricket Association</h4>' +
          '<p>' + esc(y.note || "Historical YVCA statistical records will appear here.") + '</p></div>');
        return;
      }
      set(sel, '<table class="honours-table"><tbody>' + y.items.map(function (it) {
        return '<tr><td>' + esc(it.season || "") + '</td><td>' + esc(it.text || "") + '</td></tr>';
      }).join("") + '</tbody></table>');
    },

    // ---- honour boards hub (links to live RDCA boards) ----
    honoursHub: function (sel) {
      var html = ((D().honours && D().honours.boards) || []).map(function (b) {
        var ext = !!b.external;
        return '<a class="tile" href="' + esc(b.url) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' +
                 '<div class="tile-ic"><i class="ti ' + (b.icon || "ti-link") + '"></i></div>' +
                 '<div><div class="tile-tt">' + esc(b.label) + (ext ? ' <i class="ti ti-external-link" style="font-size:12px;color:var(--muted)"></i>' : '') + flag(b) + '</div>' +
                 (b.note ? '<div style="font-size:12px;color:var(--muted);margin-top:2px">' + esc(b.note) + '</div>' : '') +
                 '</div></a>';
      }).join("");
      set(sel, html);
    },

    // ---- section about (native) ----
    // ---- Grades & Competitions: the current season structure ----
    // which = a section key (seniorMen/juniorBoys/seniorWomen/juniorGirls or the
    // plain seniors/juniors/womens), or "all" to render every group.
    competitions: function (which, sel) {
      var C = D().competitions || {};
      var MAP = { seniorMen: "seniors", seniors: "seniors",
                  juniorBoys: "juniors", juniorGirls: "juniors", juniors: "juniors",
                  seniorWomen: "womens", womens: "womens" };
      var keys = which === "all" ? ["seniors", "juniors", "womens"] : [MAP[which] || which];
      var showLabel = which === "all";
      var PH = (typeof window !== "undefined" && window.RDCA_PLAYHQ) || {};
      var phComps = PH.competitions || {};
      var ORG = "https://www.playhq.com/cricket-australia/org/ringwood-and-district-cricket-association";
      // PlayHQ resolves a grade by its short id alone, so /org/.../s/g/<gradeShort> deep-links straight to the grade.
      function norm(s){ return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
      function buildIdx(board){
        var idx = [];
        if (!board || !Array.isArray(board.comps)) return idx;
        var useCurrent = board.cutover ? (Date.now() >= Date.parse(board.cutover)) : true;
        board.comps.forEach(function (c){
          var season = (useCurrent ? c.current : c.last) || c.last || c.current || { grades: [] };
          (season.grades || []).forEach(function (g){ if (g.id) idx.push({ name: norm(g.grade || g.name), id: g.id }); });
        });
        return idx;
      }
      function gradeUrl(it, idx){
        var wShield = norm(it.shield || ""), wGrade = norm(it.grade || ""), hit = null;
        if (wShield) hit = idx.filter(function (x){ return x.name.indexOf(wShield) >= 0; })[0];
        if (!hit && wGrade) hit = idx.filter(function (x){ return x.name.indexOf(wGrade) >= 0; })[0];
        return hit ? (ORG + "/s/g/" + String(hit.id).slice(0, 8)) : null;
      }
      function render(idx){
        var html = keys.map(function (k) {
          var comp = C[k]; if (!comp) return "";
          var seasonUrl = (phComps[k] && phComps[k].url) || PH.orgUrl || ORG;
          var groups = (comp.groups || []).map(function (g) {
            var chips = (g.items || []).map(function (it) {
              var url = gradeUrl(it, idx) || seasonUrl;
              return '<a class="cg-item" href="' + esc(url) + '" target="_blank" rel="noopener" title="View ' + esc(it.grade) + ' on PlayHQ">' +
                     '<span class="cg-grade">' + esc(it.grade) + '</span>' +
                     (it.shield ? '<span class="cg-shield">' + esc(it.shield) + '</span>' : '') +
                     '<i class="ti ti-external-link cg-ext"></i></a>';
            }).join("");
            return '<div class="cg-group"><h4 class="cg-group-hd">' + esc(g.name) + '</h4>' +
                   '<div class="cg-grid">' + chips + '</div></div>';
          }).join("");
          return '<div class="cg-block">' +
            (showLabel ? '<div class="block-hed">' + esc(comp.label) + '</div>' : '') +
            (comp.intro ? '<p class="block-sub cg-intro">' + esc(comp.intro) + '</p>' : '') +
            groups + '</div>';
        }).join("");
        set(sel, html || "");
      }
      render([]); // immediate render (season-page fallback), upgraded to per-grade deep links once the board loads
      if (typeof fetch === "function") {
        var API = (typeof window !== "undefined" && window.RDCA_PLAYHQ_API) || "https://rdca-stats.carson-cfd.workers.dev/playhq";
        fetch(API, { cache: "no-cache" }).then(function (r){ return r.ok ? r.json() : null; })
          .then(function (b){ var idx = buildIdx(b); if (idx.length) render(idx); }).catch(function (){});
      }
    },

    sectionAbout: function (sectionKey, sel) {
      var _all = (D().sections || {});
      var s = _all[sectionKey];
      if (s && s.inherit && _all[s.inherit]) {
        var _b = _all[s.inherit], _m = {};
        Object.keys(_b).forEach(function (k) { _m[k] = _b[k]; });
        Object.keys(s).forEach(function (k) { _m[k] = s[k]; });
        s = _m;
      }
      if (!s || !s.aboutText) { set(sel, ""); return; }
      var icon = s.icon || "ti-trophy";
      var P = (typeof window !== "undefined" && window.RDCA_PLAYHQ) ? window.RDCA_PLAYHQ : {};
      var comp = (P.competitions || {})[s.playhqKey] || {};
      var facts = [];
      if (comp.label)        facts.push(["ti-trophy", "Competition", esc(comp.label)]);
      if (comp.season)       facts.push(["ti-calendar-event", "Season", esc(comp.season)]);
      if (s.committee && s.committee.label) {
        var cval = esc(s.committee.label);
        if (s.committee.url) cval = '<a class="sec-fact-link" href="' + esc(s.committee.url) + '">' + cval + '</a>';
        facts.push(["ti-users", "Administered by", cval]);
      }
      var factsHtml = facts.map(function (f) {
        return '<div class="sec-fact"><span class="sec-fact-ic"><i class="ti ' + f[0] + '"></i></span>' +
               '<div class="sec-fact-tx"><span>' + esc(f[1]) + '</span><b>' + f[2] + '</b></div></div>';
      }).join("");
      set(sel,
        '<div class="section-block"><div class="sec-about">' +
          '<div class="sec-about-hd">' +
            '<span class="sec-about-ic"><i class="ti ' + icon + '"></i></span>' +
            '<div><div class="sec-about-eyebrow">RDCA Section</div>' +
              '<div class="sec-about-title">About ' + esc(s.title) + '</div></div>' +
          '</div>' +
          (s.blurb ? '<div class="sec-about-lead">' + esc(s.blurb) + '</div>' : '') +
          '<div class="prose">' + s.aboutText + '</div>' +
          (factsHtml ? '<div class="sec-facts">' + factsHtml + '</div>' : '') +
        '</div></div>');
    },

    // ---- Live Match Centre: a grid of detailed game cards ----
    matchCentre: function (sel) {
      var d = D(); var games = d.matchCentre || []; var clubs = d.clubs || [];
      function mono(n){ var b=(n||"").replace(/\s*CC$/i,"").trim().split(/\s+/).filter(Boolean); return (b.length>=2?b.map(function(w){return w[0];}).join(""):(b[0]||"")).slice(0,3).toUpperCase(); }
      function clubOf(k){ for(var i=0;i<clubs.length;i++){ if(clubs[i].key===k) return clubs[i]; } return null; }
      function crest(side){
        var c = clubOf(side.club);
        var grad = (c && c.colors && c.colors.length>=2) ? ("linear-gradient(135deg,"+c.colors[0]+","+c.colors[1]+")") : "linear-gradient(135deg,var(--navy),var(--navy3))";
        return (c && c.logo)
          ? '<span class="mc-crest"><img src="'+esc(c.logo)+'" alt=""></span>'
          : '<span class="mc-crest" style="background:'+grad+'">'+esc(mono(side.name))+'</span>';
      }
      function teamRow(side){
        return '<div class="mc-team'+(side.batting?' batting':'')+'">'+ crest(side) +
          '<div class="mc-team-id"><div class="mc-team-nm">'+esc(side.name)+'</div>'+
            (side.note?'<div class="mc-team-sub">'+esc(side.note)+'</div>':(side.batting?'<div class="mc-team-sub">Batting</div>':''))+'</div>'+
          '<div class="mc-score"><b>'+esc(side.score||"")+'</b>'+(side.overs?'<span>'+esc(Math.round(+side.overs*100)/100)+' ov</span>':'')+'</div></div>';
      }
      var statusMap = { live:["LIVE","mc-live"], tea:["TEA","mc-break"], stumps:["STUMPS","mc-break"], result:["RESULT","mc-result"] };
      var dots = function(arr){ return (arr||[]).map(function(x){
        var cls = x==="4"?" d4":(x==="6"?" d6":((x==="W"||x==="w")?" dw":""));
        return '<span class="mc-dot'+cls+'">'+esc(x)+'</span>'; }).join(""); };
      function cardHtml(g) {
        var st = statusMap[g.status] || ["",""];
        return '<div class="mc-card">'+
          '<div class="mc-hd"><span class="mc-pill '+st[1]+'">'+(g.status==="live"?'<span class="mc-dot-live"></span> ':'')+st[0]+'</span>'+
            '<span class="mc-meta">'+esc(g.grade)+' · '+esc(g.round)+(g.venue?' · '+esc(g.venue):'')+'</span></div>'+
          teamRow(g.home)+ teamRow(g.away)+
          '<div class="mc-eq">'+
            '<div class="mc-eq-cell"><span>'+(g.status==="result"?"RESULT":"REQUIRED")+'</span><b'+(g.status!=="result"?' class="mc-req"':'')+'>'+esc(g.required||"-")+'</b></div>'+
            (g.partnership&&g.partnership.bat?'<div class="mc-eq-cell"><span>'+(g.status==="result"?"KEY":"PARTNERSHIP")+'</span><b>'+esc(g.partnership.bat)+'</b>'+(g.partnership.bat2?'<small>'+esc(g.partnership.bat2)+(g.partnership.runs?' · '+esc(g.partnership.runs):'')+'</small>':'')+'</div>':'')+
          '</div>'+
          '<div class="mc-eq">'+
            '<div class="mc-eq-cell"><span>BEST BOWLER</span><b>'+esc(g.bestBowler||"-")+'</b></div>'+
            '<div class="mc-eq-cell"><span>LAST WICKET</span><b>'+esc(g.lastWicket||"-")+'</b></div>'+
          '</div>'+
          ((g.lastSix&&g.lastSix.length)?'<div class="mc-last6"><span class="mc-last6-lbl">Last 6</span><div class="mc-dots">'+dots(g.lastSix)+'</div>'+(g.crr&&g.crr!=="-"?'<span class="mc-crr">CRR '+esc(g.crr)+'</span>':'')+'</div>':'')+
          '<a class="btn btn-outline-navy btn-sm mc-cta" href="'+esc(g.url||"#")+'"'+((g.url&&g.url!=="#")?' target="_blank" rel="noopener"':'')+'><i class="ti ti-external-link"></i> Match Centre</a>'+
        '</div>';
      }

      // ---- group games by division (grade) ----
      function divRank(grade) {
        if (/premier/i.test(grade)) return 0;
        var m = /division\s*(\d+)/i.exec(grade || "");
        return m ? parseInt(m[1], 10) : 900;
      }
      var buckets = {}, gradesSeen = [];
      games.forEach(function (g) {
        var key = g.grade || "Other";
        if (!buckets[key]) { buckets[key] = []; gradesSeen.push(key); }
        buckets[key].push(g);
      });
      gradesSeen.sort(function (a, b) {
        var ra = divRank(a), rb = divRank(b);
        return ra !== rb ? ra - rb : a.localeCompare(b);
      });
      var blocks = gradesSeen.map(function (key) {
        var list = buckets[key];
        var live = list.filter(function (g) { return g.status === "live"; }).length;
        var count = list.length + (list.length === 1 ? " match" : " matches") + (live ? ' · ' + live + ' live' : '');
        return '<section class="mc-division" data-grade="' + esc(key) + '">' +
          '<div class="mc-division-hd"><span class="mc-division-nm">' + esc(key) + '</span>' +
          '<span class="mc-division-ct">' + count + '</span></div>' +
          '<div class="mc-grid">' + list.map(cardHtml).join("") + '</div>' +
        '</section>';
      }).join("");
      // Grade filter — pick a grade to show only its matches (needs >1 grade).
      var filter = gradesSeen.length > 1
        ? '<div class="mc-filter"><i class="ti ti-filter mc-filter-ic"></i>' +
            '<label for="mc-grade">Grade</label>' +
            '<select id="mc-grade" class="mc-grade-select"><option value="">All grades</option>' +
            gradesSeen.map(function (k) { return '<option value="' + esc(k) + '">' + esc(k) + '</option>'; }).join("") +
            '</select></div>'
        : '';
      set(sel, filter + blocks);
    },

    // ---- Rep (representative) cricket: pathways → side containers ----
    // Each side links to line-up, fixtures, results and news. Fixtures/results
    // resolve to the PlayHQ board for the relevant competition via viewUrl().
    repCricket: function (sel) {
      var d = D(); var rc = d.repCricket; if (!rc) { set(sel, ""); return; }
      var PH = P();
      function actUrl(a){
        if (!a) return null;
        if (a.playhq && typeof PH.viewUrl === "function") return PH.viewUrl(a.playhq, "fixtures");
        if (a.playhq) { var c = (PH.competitions||{})[a.playhq]; return (c && c.url) || PH.orgUrl; }
        return a.url || null;
      }
      function resUrl(a){
        if (!a) return null;
        if (a.playhq && typeof PH.viewUrl === "function") return PH.viewUrl(a.playhq, "results");
        return a.url || null;
      }
      function act(label, icon, href, item){
        if (!href) return '<span class="rep-act rep-act-off"><i class="ti ' + icon + '"></i> ' + label + '</span>';
        var blank = item && item.blank;
        var ext = /^https?:/.test(href);
        // When a line-up isn't picked yet (blank), go to the in-site "not yet
        // selected" page. Honour a placeholder URL already set in the data (it
        // carries the team name as the title); otherwise build one. Use the
        // team name from item.repName when present so the page names the team,
        // not the action ("U12 Boys Rep Team — not yet selected", not "Line-up").
        var hr;
        if (blank) {
          hr = /\/placeholder\.html\?/.test(href)
            ? esc(href)
            : ('/placeholder?title=' + encodeURIComponent((item && item.repName) || label) + '&status=tbs');
        } else {
          hr = esc(href);
        }
        var attrs = (ext && !blank) ? ' target="_blank" rel="noopener"' : '';
        return '<a class="rep-act" href="' + hr + '"' + attrs + '><i class="ti ' + icon + '"></i> ' + label + flag(item) + '</a>';
      }
      var html = (rc.pathways || []).map(function (p) {
        var cards = (p.sides || []).map(function (s) {
          return '<div class="rep-card">' +
            '<div class="rep-card-hd"><div class="rep-ic"><img src="/rdca-logo.png" alt=""></div>' +
              '<div><div class="rep-name">' + esc(s.name) + flag(s) + '</div>' +
              (s.cat ? '<div class="rep-cat">' + esc(s.cat) + '</div>' : '') + '</div></div>' +
            '<div class="rep-acts">' +
              act("Line-up", "ti-users-group", (s.lineup && (s.lineup.url||"#")) , s.lineup) +
              act("Fixtures", "ti-calendar-event", actUrl(s.fixtures), s.fixtures) +
              act("Results", "ti-chart-bar", resUrl(s.results), s.results) +
              act("News", "ti-news", (s.news && s.news.url), s.news) +
            '</div></div>';
        }).join("");
        return '<div class="rep-path"><div class="rep-path-hd"><h3>' + esc(p.label) + '</h3>' +
               (p.blurb ? '<p>' + esc(p.blurb) + '</p>' : '') + '</div>' +
               '<div class="rep-grid">' + cards + '</div></div>';
      }).join("");
      set(sel, html);
    },

    // ---- section code of conduct (native) ----
    sectionConduct: function (sectionKey, sel) {
      // Code of Conduct temporarily hidden across the site (Carson, Nov 2026).
      // Remove the next line to restore the per-section Code of Conduct panel.
      set(sel, ""); return;
      var _all = (D().sections || {});
      var s = _all[sectionKey];
      if (s && s.inherit && _all[s.inherit]) {
        var _b = _all[s.inherit], _m = {};
        Object.keys(_b).forEach(function (k) { _m[k] = _b[k]; });
        Object.keys(s).forEach(function (k) { _m[k] = s[k]; });
        s = _m;
      }
      if (!s || !s.conduct) { set(sel, ""); return; }
      var c = s.conduct;
      // Downloadable PDF hosted with the site (replaces the old rdca.com link).
      // Per-section file overrides the shared association-wide Code of Conduct.
      var file = c.file || "/docs/RDCA-Code-of-Conduct.pdf";
      var dl = '<div style="margin-top:14px"><a class="btn btn-navy btn-sm" href="' + esc(file) + '" download>' +
               '<i class="ti ti-download"></i> Download the ' + esc(s.title) + ' Code of Conduct (PDF)</a></div>';
      set(sel, '<div class="section-block"><div class="block-hed">Code of Conduct</div><div class="prose">' + (c.summary || '') + '</div>' + dl + '</div>');
    },

    // ---- board of management ----
    board: function (sel) {
      var members = ((D().board && D().board.members) || []);
      function initials(n){ return (n||"").split(/\s+/).map(function(w){return w[0]||"";}).join("").slice(0,2).toUpperCase(); }
      var html = members.map(function (m) {
        var av = m.photo
          ? '<div class="board-av"><img src="' + esc(m.photo) + '" alt="' + esc(m.name) + '" loading="lazy"></div>'
          : '<div class="board-av board-av-init">' + esc(initials(m.name)) + '</div>';
        var c = '';
        if (m.phone) c += '<a class="bc-link" href="tel:' + esc(m.phone.replace(/\s+/g,'')) + '"><span class="bc-ic"><i class="ti ti-phone"></i></span><span class="bc-val">' + esc(m.phone) + '</span></a>';
        if (m.email) c += '<a class="bc-link" href="mailto:' + esc(m.email) + '"><span class="bc-ic"><i class="ti ti-mail"></i></span><span class="bc-val">' + esc(m.email) + '</span></a>';
        return '<div class="board-card">' + av +
          '<div class="board-name">' + esc(m.name) + flag(m) + '</div>' +
          '<div class="board-role">' + esc(m.role) + '</div>' +
          (c ? '<div class="board-contact">' + c + '</div>' : '') +
        '</div>';
      }).join("");
      set(sel, '<div class="board-grid">' + html + '</div>');
    },

    // ---- premiers timeline ----
    premiers: function (sel) {
      var h = D().honours || {}, db = h.db || {};
      var labels = db.gradeLabels || {};
      // Merge the two layers: db.premiers is the SQL import (1919/20 -> 2020/21,
      // grade codes); h.premiers is the workbook layer that carries the recent
      // seasons (2021/22 -> current). db wins the overlap (richer historical
      // grades); h fills the recent seasons db lacks. Sorted newest-first.
      var byS = {};
      (db.premiers || []).forEach(function (r) { if (r && r.season) byS[r.season] = r; });
      (h.premiers || []).forEach(function (r) { if (r && r.season && !byS[r.season]) byS[r.season] = r; });
      var list = Object.keys(byS).map(function (k) { return byS[k]; });
      function _yr(s) { var m = /^(\d{4})/.exec(s || ""); return m ? +m[1] : 0; }
      list.sort(function (a, b) { return _yr(b.season) - _yr(a.season); });
      if (!list.length) { set(sel, '<p class="muted">No premiership records yet.</p>'); return; }
      var rows = list.map(function (r, i) {
        var id = "pr-" + i;
        var w = (r.winners || []).filter(function (x) { return x.club; });
        var chips = w.slice(0, 4).map(function (x) {
          return '<span class="pr-chip">' + esc(labels[x.grade] || x.grade) + ': <b>' + esc(x.club) + '</b></span>';
        }).join("") + (w.length > 4 ? '<span class="pr-more">+' + (w.length - 4) + ' more</span>' : '');
        var full = '<div class="pr-full">' + w.map(function (x) {
          return '<div class="pr-row"><span>' + esc(labels[x.grade] || x.grade) + '</span><b>' + esc(x.club) + '</b></div>';
        }).join("") + '</div>';
        return '<tr><td class="aw-s"><button class="hof-name" data-bio="' + id + '">' + esc(r.season) + '</button></td>' +
               '<td>' + chips + '</td></tr>' +
               '<tr class="hof-bio" id="' + id + '"><td colspan="2"><div class="hof-bio-in"><h4>' + esc(r.season) +
               ' premierships <span class="hof-yr">' + w.length + ' grades</span></h4>' + full + '</div></td></tr>';
      }).join("");
      set(sel, '<p class="block-sub">' + list.length + ' seasons of premiership records, ' +
        esc(list[list.length - 1].season) + ' to ' + esc(list[0].season) + '. Select a season for the full list.</p>' +
        '<table class="honours-table hof-table"><thead><tr><th style="width:120px">Season</th><th>Premiers</th></tr></thead><tbody>' + rows + '</tbody></table>');
    },


    // ---- umpire links ----
    umpires: function (sel) {
      var u = D().umpires || {};
      var html = (u.links || []).map(function (l) {
        var ext = !!l.external;
        return '<a class="tile" href="' + esc(l.url) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' +
                 '<div class="tile-ic"><i class="ti ' + (l.icon || "ti-link") + '"></i></div>' +
                 '<div><div class="tile-tt">' + esc(l.label) + (ext ? ' <i class="ti ti-external-link" style="font-size:12px;color:var(--muted)"></i>' : '') + flag(l) + '</div></div></a>';
      }).join("");
      set(sel, html);
    },

    // ---- PlayHQ competition cards (Competition Hub) ----
    playhqCompetitions: function (sel) {
      var comps = (P().competitions) || {};
      var html = Object.keys(comps).map(function (k) {
        var c = comps[k];
        return '<div class="playhq-card">' +
                 '<span class="playhq-badge"><i class="ti ti-external-link"></i> PlayHQ</span>' +
                 '<h3>' + esc(c.label) + '</h3>' +
                 '<p>Fixtures, results and ladders for ' + esc(c.label) + ' are live on PlayHQ.' +
                   (c.season ? ' <span class="dim">(' + esc(c.season) + ')</span>' : '') + flag(c) + '</p>' +
                 '<div class="playhq-actions">' +
                   '<a class="btn btn-red btn-sm" href="' + esc(c.url) + '" target="_blank" rel="noopener">View on PlayHQ <i class="ti ti-external-link"></i></a>' +
                 '</div></div>';
      }).join("");
      set(sel, html);
    },

    // ---- One Competition Hub board (view = "fixtures" | "results" | "ladders") ----
    // Renders a grade card per competition. The CTA deep-links to that board on
    // PlayHQ via RDCA_PLAYHQ.viewUrl(). When CONFIG.api is enabled this is the
    // mount point that will instead render the live table inline.
    playhqBoard: function (sel, view) {
      var PH = P();
      var comps = PH.competitions || {};
      var meta = ((PH.views || []).filter(function (v) { return v.key === view; })[0]) || {};
      var cta  = meta.cta || "View on PlayHQ";
      var html = Object.keys(comps).map(function (k) {
        var c = comps[k];
        var url = (typeof PH.viewUrl === "function") ? PH.viewUrl(k, view) : (c.url || PH.orgUrl);
        return '<div class="playhq-card">' +
                 '<span class="playhq-badge"><i class="ti ti-external-link"></i> PlayHQ</span>' +
                 '<h3>' + esc(c.label) + '</h3>' +
                 '<p>' + esc(meta.label || "") + ' for ' + esc(c.label) + ' on PlayHQ.' +
                   (c.season ? ' <span class="dim">(' + esc(c.season) + ')</span>' : '') + flag(c) + '</p>' +
                 '<div class="playhq-actions">' +
                   '<a class="btn btn-red btn-sm" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(cta) + ' <i class="ti ti-external-link"></i></a>' +
                 '</div></div>';
      }).join("");
      set(sel, html);
    },

    // ---- Live PlayHQ hub: real ladders / results / fixtures from data/playhq.json.
    //      Shows last season until data.cutover, then the current season. On any
    //      failure it leaves the mount's existing fallback content untouched. ----
    playhqHub: function (sel) {
      var mount = (typeof sel === "string") ? document.querySelector(sel) : sel;
      if (!mount || typeof fetch !== "function") return;
      var wantLeaders = !!(mount.getAttribute && mount.getAttribute("data-leaders"));
      var LEAD_API = "https://rdca-stats.carson-cfd.workers.dev/leaders";
      var PHQ_ORG = (typeof window !== "undefined" && window.RDCA_PLAYHQ && window.RDCA_PLAYHQ.orgUrl) || "https://www.playhq.com/cricket-australia/org/ringwood-and-district-cricket-association";
      // Each result links to PlayHQ for the full scorecard (per-game URL when the feed carries a game id, else the org page).
      function phqResultUrl(r) { return (r && r.id) ? ("https://www.playhq.com/cricket-australia/games/" + r.id) : PHQ_ORG; }
      var leadReq = 0;
      // Prefer the live rdca-stats Worker (window.RDCA_PLAYHQ_API); fall back to the
      // committed static data/playhq.json if the Worker is absent or unreachable.
      var API = (typeof window !== "undefined" && window.RDCA_PLAYHQ_API) || null;
      function getStatic() { return fetch("/data/playhq.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }); }
      (API
        ? fetch(API, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(getStatic)
        : getStatic())
        .then(function (data) {
          if (!data || !Array.isArray(data.comps) || !data.comps.length) return;
          var useCurrent = Date.now() >= Date.parse(data.cutover);
          var phase = useCurrent ? "current" : "last";
          function seasonOf(c) { return c[phase] || c.last || c.current || { grades: [] }; }
          // Optional: restrict this hub to only grades whose name contains data-grades
          // (e.g. the T20 page passes data-grades="Big Bash" so it shows ONLY the Big Bash grade).
          var onlyGrade = (mount.getAttribute && mount.getAttribute("data-grades")) || null;
          if (onlyGrade) {
            var og = onlyGrade.toLowerCase();
            data.comps.forEach(function (c) {
              ["last", "current"].forEach(function (ph) {
                if (c[ph] && Array.isArray(c[ph].grades))
                  c[ph].grades = c[ph].grades.filter(function (gr) { return String(gr.grade || "").toLowerCase().indexOf(og) >= 0; });
              });
            });
            data.comps = data.comps.filter(function (c) { return (seasonOf(c).grades || []).length; });
            if (!data.comps.length) { mount.innerHTML = '<p class="phb-empty"><i class="ti ti-cricket"></i> Big Bash ladder, results and fixtures appear here once the competition is under way.</p>'; return; }
          }
          // Natural grade order for every dropdown: Premier 1.1…2.5, A–L, T20, juniors, women's.
          function gradeKey(name){
            var s = String(name || "").toLowerCase(), m;
            if (m = /premier\s*(\d+)\.(\d+)/.exec(s)) return [0, +m[1], +m[2], 0];
            if (m = /women'?s?\s*([a-z])\b/.exec(s)) return [1, 0, 0, m[1].charCodeAt(0)];
            if (m = /^\s*([a-z])\s*grade\b/.exec(s)) return [2, 0, 0, m[1].charCodeAt(0)];
            if (/t20|big bash/.test(s)) return [3, 0, 0, 0];
            if (m = /u(\d+)\D*?(\d+)?/.exec(s)) return [4, -(+m[1]), (m[2] ? +m[2] : 999), 0];
            if (m = /girls\s*stage\s*(\d+)/.exec(s)) return [5, +m[1], 0, 0];
            if (/mini\s*bash/.test(s)) return [6, 0, 0, 0];
            return [7, 0, 0, 0];
          }
          function gradeCmp(a, b){ var ka = gradeKey(a.grade), kb = gradeKey(b.grade), i; for (i = 0; i < 4; i++){ if (ka[i] !== kb[i]) return ka[i] - kb[i]; } return String(a.grade || "").localeCompare(String(b.grade || "")); }
          data.comps.forEach(function (c){ ["last", "current"].forEach(function (ph){ if (c[ph] && Array.isArray(c[ph].grades)) c[ph].grades.sort(gradeCmp); }); });
          // Full Match Centre only: lift the Over-40s Veterans T20 into its own comp tab.
          // Built from the real Vets T20 grade(s) in the feed; if those exist only for last
          // season, this comp carries that season and renders without a "Live" badge.
          if (wantLeaders) {
            var VET_RE = /vet/i;
            function pullVets(ph) {
              var out = [];
              data.comps.forEach(function (c) {
                var se = c[ph]; if (!se || !Array.isArray(se.grades)) return;
                se.grades.forEach(function (g) { if (VET_RE.test(g.grade || "")) out.push({ g: g, season: se.season }); });
              });
              return out;
            }
            var vCur = pullVets("current"), vLast = pullVets("last");
            if (vCur.length || vLast.length) {
              var vc = { key: "Veterans T20" };
              if (vCur.length) vc.current = { season: vCur[0].season, grades: vCur.map(function (x) { return x.g; }) };
              if (vLast.length) vc.last = { season: vLast[0].season, grades: vLast.map(function (x) { return x.g; }) };
              vc._lastOnly = !vCur.length;   // only last-season data is available
              data.comps.push(vc);
            }
          }
          function n(x) { return x == null ? "&ndash;" : String(x); }
          function pc(x) { return x == null ? "&ndash;" : (Math.round(x * 1000) / 1000); }
          var ci = 0, gi = 0, giR = 0, giF = 0, giP = 0;   // gi=ladder, giR=results, giF=fixtures, giP=top performers (independent grade selects)
          function grades() { var s = seasonOf(data.comps[ci]); return (s && s.grades) || []; }

          // ---- club-crest resolver: match a PlayHQ team name to a club logo ----
          // PlayHQ names look like "North Ringwood 1XI" / "St Andrews 1XI"; the club
          // name is the leading portion, so pop trailing tokens until a club matches.
          var CLUBS = (D().clubs) || [];
          function slug(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
          // On the T20 page (data-logos="t20") use each club's ORIGINAL logo (logoT20);
          // everywhere else uses the current main logo. Lets the T20 Big Bash keep the
          // original crests while the rest of the site moves to the new club logos.
          var useT20 = !!(mount.getAttribute && mount.getAttribute("data-logos") === "t20");
          function logoOf(c) { return (useT20 && c.logoT20) ? c.logoT20 : c.logo; }
          var CREST = {};
          CLUBS.forEach(function (c) {
            if (!c) return; var lg = logoOf(c); if (!lg) return;
            CREST[slug(c.key)] = lg;
            CREST[slug(String(c.name || "").replace(/cc\s*$/i, ""))] = lg;
          });
          function crestFor(team) {
            var toks = String(team || "").split(/\s+/).filter(Boolean);
            while (toks.length) { var k = slug(toks.join("")); if (CREST[k]) return CREST[k]; toks.pop(); }
            return null;
          }
          function monogram(team) {
            var w = String(team || "").replace(/\b\d*x\.?i+\b/ig, "").trim().split(/\s+/).filter(Boolean);
            return ((w[0] || "").charAt(0) + ((w[1] || "").charAt(0) || "")).toUpperCase() || "?";
          }
          function crest(team) {
            var l = crestFor(team);
            return l ? '<span class="phb-crest"><img src="' + esc(l) + '" alt="" loading="lazy"></span>'
                     : '<span class="phb-crest phb-mono">' + esc(monogram(team)) + '</span>';
          }
          // Recent form (newest-first list -> last 5, rendered oldest-left)
          function formChips(team, results) {
            var seq = [];
            for (var i = 0; i < results.length && seq.length < 5; i++) {
              var r = results[i];
              if (r.home !== team && r.away !== team) continue;
              seq.push(!r.winner ? "D" : (r.winner === team ? "W" : "L"));
            }
            if (!seq.length) return '<span class="phb-form phb-form-none">&ndash;</span>';
            return '<span class="phb-form">' + seq.reverse().map(function (o) {
              return '<i class="phb-fp phb-fp-' + o + '">' + o + '</i>';
            }).join("") + '</span>';
          }
          var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
          function dchip(iso) {
            var d = iso ? new Date(iso) : null;
            if (!d || isNaN(d)) return '<div class="phb-fx-dt"><span class="phb-fx-d">&ndash;</span></div>';
            return '<div class="phb-fx-dt"><span class="phb-fx-d">' + d.getDate() + '</span><span class="phb-fx-m">' + MON[d.getMonth()] + '</span></div>';
          }
          function ldrRows(list, valFn, subFn) {
            return (list && list.length) ? list.map(function (p, i) {
              return '<div class="bbl-row"><span class="bbl-rk' + (i < 3 ? ' m' + (i + 1) : '') + '">' + (i + 1) + '</span>' + crest(p.team) +
                '<div class="bbl-id"><div class="bbl-nm">' + esc(p.name) + '</div><div class="bbl-tm">' + esc(p.team) + '</div></div>' +
                '<div class="bbl-val"><b>' + valFn(p) + '</b><span>' + subFn(p) + '</span></div></div>';
            }).join("") : '<p class="phb-empty">&mdash;</p>';
          }
          // Search across all comps' grades by grade name or club, then switch to it.
          function searchGrades(q) {
            q = String(q || "").trim().toLowerCase(); if (!q) return null;
            for (var c = 0; c < data.comps.length; c++) {
              var gl = (seasonOf(data.comps[c]).grades) || [];
              for (var gx = 0; gx < gl.length; gx++) {
                if (String(gl[gx].grade || "").toLowerCase().indexOf(q) >= 0) return { c: c, g: gx };
              }
            }
            for (var c2 = 0; c2 < data.comps.length; c2++) {
              var gl2 = (seasonOf(data.comps[c2]).grades) || [];
              for (var gy = 0; gy < gl2.length; gy++) {
                var teams = (gl2[gy].ladder || []).concat(gl2[gy].results || []);
                for (var t = 0; t < teams.length; t++) {
                  var nm = (teams[t].team || teams[t].home || "") + " " + (teams[t].away || "");
                  if (nm.toLowerCase().indexOf(q) >= 0) return { c: c2, g: gy };
                }
              }
            }
            return null;
          }

          function render() {
            var comp = data.comps[ci], season = seasonOf(comp), gs = grades();
            if (gi >= gs.length) gi = 0;
            var g = gs[gi] || { ladder: [], results: [], fixtures: [] };
            var tabs = data.comps.map(function (c, i) {
              return '<button class="phb-comp' + (i === ci ? ' active' : '') + '" data-i="' + i + '">' + esc(c.key) + '</button>';
            }).join("");
            function gradeOpts(sel){ return gs.map(function (x, i) { return '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + esc(x.grade) + '</option>'; }).join(""); }
            var opts = gradeOpts(gi);
            if (giR >= gs.length) giR = 0; if (giF >= gs.length) giF = 0; if (giP >= gs.length) giP = 0;
            var optsR = gradeOpts(giR), optsF = gradeOpts(giF), optsP = gradeOpts(giP);
            var gR = gs[giR] || { ladder: [], results: [], fixtures: [] };
            var gF = gs[giF] || { ladder: [], results: [], fixtures: [] };
            var gP = gs[giP] || { ladder: [], results: [], fixtures: [] };
            var note = (useCurrent && !comp._lastOnly)
              ? '<span class="phb-live"><i class="phb-dot"></i> Live</span> ' + esc(season.season)
              : esc(season.season) + ' <span class="phb-last">last season &middot; final ladders &amp; results</span>';

            var maxPct = 0; g.ladder.forEach(function (r) { var v = parseFloat(r.pct); if (!isNaN(v) && v > maxPct) maxPct = v; });
            var lad = g.ladder.length
              ? '<div class="phb-ltw"><table class="phb-lt"><thead><tr><th class="phb-c-pos">#</th><th class="phb-c-team">Team</th><th class="phb-c-form">Form</th><th>P</th><th>W</th><th>L</th><th class="phb-c-pct">%</th><th class="phb-c-pts">Pts</th></tr></thead><tbody>' +
                g.ladder.map(function (r) {
                  var pv = parseFloat(r.pct); var fill = (!isNaN(pv) && maxPct > 0) ? Math.max(5, Math.round(pv / maxPct * 100)) : 0;
                  return '<tr' + (r.pos === 1 ? ' class="phb-lead"' : (r.pos <= 2 ? ' class="phb-top"' : '')) + '>' +
                    '<td class="phb-c-pos"><span class="phb-pos">' + r.pos + '</span></td>' +
                    '<td class="phb-c-team"><span class="phb-tm">' + crest(r.team) + '<span class="phb-tn">' + esc(r.team) + '</span></span></td>' +
                    '<td class="phb-c-form">' + formChips(r.team, g.results || []) + '</td>' +
                    '<td>' + n(r.p) + '</td><td>' + n(r.w) + '</td><td>' + n(r.l) + '</td>' +
                    '<td class="phb-c-pct"><span class="phb-pctv">' + pc(r.pct) + '</span><span class="phb-meter"><i style="width:' + fill + '%"></i></span></td>' +
                    '<td class="phb-c-pts"><b class="phb-pts">' + n(r.pts) + '</b></td></tr>';
                }).join("") + '</tbody></table>' +
                '<div class="phb-ladder-legend"><span><i class="phb-fp phb-fp-W">W</i> <i class="phb-fp phb-fp-L">L</i> last five, newest right</span><span>Top team leads &middot; % separates teams on equal points</span></div></div>'
              : (((g.results && g.results.length) || (g.fixtures && g.fixtures.length))
                  ? '<p class="phb-empty"><i class="ti ti-info-circle"></i> This grade doesn\'t use a competition ladder &mdash; see results and fixtures below.</p>'
                  : '<p class="phb-empty"><i class="ti ti-clock-hour-4"></i> Ladder populates once the season is under way.</p>');

            var res = gR.results.length
              ? gR.results.slice(0, 6).map(function (r) {
                  function side(name, isWin, dim, score) {
                    return '<div class="phb-side' + (isWin ? ' win' : '') + (dim ? ' dim' : '') + '">' + crest(name) +
                      '<span class="phb-sn">' + esc(name) + '</span>' +
                      (score ? '<span class="phb-sc">' + esc(score) + '</span>' : '') +
                      (isWin ? '<span class="phb-won">WON</span>' : '') + '</div>';
                  }
                  var hw = r.winner === r.home, aw = r.winner === r.away, decided = !!r.winner;
                  return '<a class="phb-res" href="' + phqResultUrl(r) + '" target="_blank" rel="noopener" title="View this match on PlayHQ">' +
                    '<div class="phb-res-top"><span class="phb-rnd">' + esc(r.round || "") + '</span><span class="phb-date">' + esc((r.date || "").slice(0, 10)) + ' <i class="ti ti-external-link phb-res-ext"></i></span></div>' +
                    side(r.home, hw, decided && !hw, r.homeScore) + side(r.away, aw, decided && !aw, r.awayScore) +
                    (decided ? '' : '<div class="phb-res-tie">Tie / no result</div>') +
                    '</a>';
                }).join("")
              : '<p class="phb-empty"><i class="ti ti-cricket"></i> No results yet.</p>';

            var fix = gF.fixtures.length
              ? gF.fixtures.slice(0, 8).map(function (r) {
                  return '<div class="phb-fx">' + dchip(r.date) +
                    '<div class="phb-fx-main"><div class="phb-fx-teams">' +
                      crest(r.home) + '<span class="phb-fx-tn">' + esc(r.home) + '</span>' +
                      '<span class="phb-v">v</span>' +
                      crest(r.away) + '<span class="phb-fx-tn">' + esc(r.away) + '</span></div>' +
                    '<div class="phb-fx-meta">' + esc(r.round || "") + '</div></div></div>';
                }).join("")
              : '<p class="phb-empty"><i class="ti ti-calendar-off"></i> No upcoming fixtures.</p>';

            var _gen = data.generatedAt ? new Date(data.generatedAt) : null;
            function _upd(){ return _gen ? ('Updated ' + _gen.toLocaleDateString('en-AU',{day:'numeric',month:'short'}) + ', ' + _gen.toLocaleTimeString('en-AU',{hour:'numeric',minute:'2-digit'})) : ''; }
            var _lastR = (g.results && g.results[0] && g.results[0].round) || '';
            var _nextR = (g.fixtures && g.fixtures[0] && g.fixtures[0].round) || '';
            var _lastRP = (gP.results && gP.results[0] && gP.results[0].round) || '';
            function _sub(round){ return '<div class="phb-sub"><i class="ti ti-refresh"></i> ' + (round ? (esc(round) + ' &middot; ') : '') + _upd() + '</div>'; }
            var _ladderCol =
                '<div class="phb-col phb-ladder" id="ladder"><div class="phb-ch phb-ch-sel"><span><i class="ti ti-list-numbers"></i> Ladder</span>' + (gs.length > 1 ? '<select class="phb-grade-ladder phb-grade-mini" aria-label="Choose a grade for the ladder">' + opts + '</select>' : '') + '</div>' + _sub(_lastR ? ('After ' + _lastR) : '') + lad + '</div>';
            var _rfGrid =
                '<div class="phb-grid2">' +
                  '<div class="phb-col" id="results"><div class="phb-ch phb-ch-sel"><span><i class="ti ti-chart-bar"></i> Recent Results</span>' + (gs.length > 1 ? '<select class="phb-grade-res phb-grade-mini" aria-label="Choose a grade for results">' + optsR + '</select>' : '') + '</div>' + _sub(_lastR ? ('After ' + _lastR) : '') + res + '</div>' +
                  '<div class="phb-col" id="fixtures"><div class="phb-ch phb-ch-sel"><span><i class="ti ti-calendar-event"></i> Upcoming Fixtures</span>' + (gs.length > 1 ? '<select class="phb-grade-fix phb-grade-mini" aria-label="Choose a grade for fixtures">' + optsF + '</select>' : '') + '</div>' + _sub(_nextR ? ('Next: ' + _nextR) : '') + fix + '</div>' +
                '</div>';
            // T20 Big Bash AND the full Match Centre show Results & Fixtures above the
            // Ladder (Carson, Nov 2026); the plain competition hub keeps the Ladder first.
            var _hubBody = (useT20 || wantLeaders) ? (_rfGrid + _ladderCol) : (_ladderCol + _rfGrid);
            mount.innerHTML =
              '<div class="phb">' +
                '<div class="phb-bar">' + (data.comps.length > 1 ? '<div class="phb-tabs">' + tabs + '</div>' : '') +
                  '<div class="phb-bar-r">' +
                    (wantLeaders ? '<input class="phb-search" type="search" placeholder="Search grade or club…" aria-label="Search grade or club">' : '') +
                    (gs.length > 1 ? '' : '<span class="phb-grade-single">' + esc(g.grade || season.season || '') + '</span>') +
                  '</div></div>' +
                '<div class="phb-season">' + note + '</div>' +
                _hubBody +
                (wantLeaders ? '<div class="phb-perf"><div class="phb-ch phb-perf-hd phb-ch-sel"><span><i class="ti ti-trophy"></i> Season&rsquo;s Top Performers</span>' + (gs.length > 1 ? '<select class="phb-grade-perf phb-grade-mini" aria-label="Choose a grade for top performers">' + optsP + '</select>' : '<span class="phb-perf-g">' + esc(gP.grade) + '</span>') + '</div>' + _sub(_lastRP ? ('After ' + _lastRP) : '') + '<div id="phb-ldr"><p class="phb-empty"><i class="ti ti-loader"></i> Loading player stats…</p></div></div>' : '') +
              '</div>';
            if (wantLeaders && gP.id) {
              var req = ++leadReq;
              fetch(LEAD_API + "?grade=" + encodeURIComponent(gP.id), { cache: "no-cache" })
                .then(function (r) { return r.ok ? r.json() : null; })
                .then(function (j) {
                  if (req !== leadReq) return;
                  var el = mount.querySelector("#phb-ldr"); if (!el) return;
                  if (!j || j.error || (!(j.runs && j.runs.length) && !(j.wickets && j.wickets.length))) {
                    el.innerHTML = '<p class="phb-empty"><i class="ti ti-cricket"></i> Player stats appear once matches are scored.</p>'; return;
                  }
                  el.innerHTML =
                    '<div class="bbl-grid">' +
                      '<div class="bbl-col"><div class="phb-ch"><i class="ti ti-trending-up"></i> Top Run Scorers</div>' + ldrRows(j.runs, function (p) { return p.runs; }, function (p) { return (p.inns || 0) + ' inns &middot; ' + (p.balls || 0) + ' balls'; }) + '</div>' +
                      '<div class="bbl-col"><div class="phb-ch"><i class="ti ti-wind"></i> Leading Wicket Takers</div>' + ldrRows(j.wickets, function (p) { return p.wickets; }, function (p) { return (p.overs==null?0:Math.round(+p.overs*100)/100) + ' ov'; }) + '</div>' +
                      '<div class="bbl-col"><div class="phb-ch"><i class="ti ti-hand-stop"></i> Dismissals</div>' + ldrRows(j.dismissals, function (p) { return p.total; }, function (p) { return p.catches + 'c &middot; ' + p.stumpings + 'st &middot; ' + p.runouts + 'ro'; }) + '</div>' +
                    '</div>' +
                    '<div class="phb-key"><b>Dismissals key:</b> <span class="phb-key-i">c</span> caught &middot; <span class="phb-key-i">st</span> stumped &middot; <span class="phb-key-i">ro</span> run out</div>';
                }).catch(function () { });
            } else if (wantLeaders) {
              // No PlayHQ grade id (e.g. a last-season grade) -> no leaderboard feed; replace the spinner.
              var _ldr = mount.querySelector("#phb-ldr");
              if (_ldr) _ldr.innerHTML = '<p class="phb-empty"><i class="ti ti-cricket"></i> Player stats appear once matches are scored.</p>';
            }
          }
          // Remember the visitor's last competition + grades on the full Match Centre hub.
          var PKEY = "rdca_mc_sel";
          function save(){ if (!wantLeaders) return; try { localStorage.setItem(PKEY, JSON.stringify({ c: ci, gi: gi, giR: giR, giF: giF, giP: giP })); } catch (e) {} }
          if (wantLeaders) { try {
            var _s = JSON.parse(localStorage.getItem(PKEY) || "null");
            if (_s && _s.c >= 0 && _s.c < data.comps.length) {
              ci = _s.c; var _n = (grades() || []).length;
              gi = (_s.gi >= 0 && _s.gi < _n) ? _s.gi : 0;
              giR = (_s.giR >= 0 && _s.giR < _n) ? _s.giR : 0;
              giF = (_s.giF >= 0 && _s.giF < _n) ? _s.giF : 0;
              giP = (_s.giP >= 0 && _s.giP < _n) ? _s.giP : 0;
            }
          } catch (e) {} }
          render();
          // Deep-link to a board (/match-centre#fixtures | #results | #ladder) once it exists.
          if (/^#(ladder|results|fixtures)$/.test(location.hash)) {
            var _a = mount.querySelector(location.hash); if (_a) setTimeout(function(){ _a.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
          }
          mount.addEventListener("click", function (e) {
            var b = e.target.closest(".phb-comp"); if (!b) return;
            ci = +b.getAttribute("data-i"); gi = 0; giR = 0; giF = 0; giP = 0; render(); save();
          });
          mount.addEventListener("change", function (e) {
            if (e.target.classList.contains("phb-grade-res")) { giR = +e.target.value; render(); save(); }
            else if (e.target.classList.contains("phb-grade-fix")) { giF = +e.target.value; render(); save(); }
            else if (e.target.classList.contains("phb-grade-perf")) { giP = +e.target.value; render(); save(); }
            else if (e.target.classList.contains("phb-grade-ladder")) { gi = +e.target.value; render(); save(); }
            else if (e.target.classList.contains("phb-grade")) { gi = +e.target.value; render(); save(); }
          });
          var searchTimer = null;
          mount.addEventListener("input", function (e) {
            if (!e.target.classList.contains("phb-search")) return;
            var val = e.target.value;
            if (searchTimer) clearTimeout(searchTimer);
            searchTimer = setTimeout(function () {
              if (String(val).trim().length < 2) return;
              var hit = searchGrades(val);
              if (hit && (hit.c !== ci || hit.g !== gi)) {
                ci = hit.c; gi = hit.g; giR = hit.g; giF = hit.g; giP = hit.g; render(); save();
                var inp = mount.querySelector(".phb-search");
                if (inp) { inp.value = val; inp.focus(); }
              }
            }, 350);
          });
        })
        .catch(function () { /* keep fallback content */ });
    },

    // ---- T20 Big Bash player leaderboards (runs / wickets / dismissals) ----
    bigBashLeaders: function (sel) {
      var mount = (typeof sel === "string") ? document.querySelector(sel) : sel;
      if (!mount || typeof fetch !== "function") return;
      var API = (typeof window !== "undefined" && window.RDCA_PLAYHQ_API) || null;
      function getStatic() { return fetch("/data/playhq.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }); }
      var clubs = (D().clubs) || [];
      function slug(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
      var CREST = {};
      clubs.forEach(function (c) { if (!c) return; var lg = c.logoT20 || c.logo; if (!lg) return; CREST[slug(c.key)] = lg; CREST[slug(String(c.name || "").replace(/cc\s*$/i, ""))] = lg; });
      function crestFor(team) { var t = String(team || "").split(/\s+/).filter(Boolean); while (t.length) { var k = slug(t.join("")); if (CREST[k]) return CREST[k]; t.pop(); } return null; }
      function mono(team) { var w = String(team || "").replace(/\b(t20|mens|senior|men|cc)\b/ig, "").trim().split(/\s+/).filter(Boolean); return ((w[0] || "").charAt(0) + ((w[1] || "").charAt(0) || "")).toUpperCase() || "?"; }
      function crest(team) { var l = crestFor(team); return l ? '<span class="phb-crest"><img src="' + esc(l) + '" alt="" loading="lazy"></span>' : '<span class="phb-crest phb-mono">' + esc(mono(team)) + '</span>'; }
      function rows(list, valFn, subFn) {
        return (list && list.length) ? list.map(function (p, i) {
          return '<div class="bbl-row"><span class="bbl-rk' + (i < 3 ? ' m' + (i + 1) : '') + '">' + (i + 1) + '</span>' + crest(p.team) +
            '<div class="bbl-id"><div class="bbl-nm">' + esc(p.name) + '</div><div class="bbl-tm">' + esc(p.team) + '</div></div>' +
            '<div class="bbl-val"><b>' + valFn(p) + '</b><span>' + subFn(p) + '</span></div></div>';
        }).join("") : '<p class="phb-empty"><i class="ti ti-cricket"></i> Published once matches are played.</p>';
      }
      (API
        ? fetch(API, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(getStatic)
        : getStatic())
        .then(function (data) {
          var bb = data && data.bigBash; if (!bb) return;
          mount.innerHTML =
            '<div class="bbl-grid">' +
              '<div class="bbl-col"><div class="phb-ch"><i class="ti ti-trending-up"></i> Top Run Scorers</div>' +
                rows(bb.runs, function (p) { return p.runs; }, function (p) { return p.balls + " balls"; }) + '</div>' +
              '<div class="bbl-col"><div class="phb-ch"><i class="ti ti-wind"></i> Leading Wicket Takers</div>' +
                rows(bb.wickets, function (p) { return p.wickets; }, function (p) { return (Math.round(+p.overs*100)/100) + " ov"; }) + '</div>' +
              '<div class="bbl-col"><div class="phb-ch"><i class="ti ti-hand-stop"></i> Dismissals</div>' +
                rows(bb.dismissals, function (p) { return p.total; }, function (p) { return p.catches + 'c &middot; ' + p.stumpings + 'st &middot; ' + p.runouts + 'ro'; }) + '</div>' +
            '</div>' +
            '<div class="phb-key"><b>Dismissals key:</b> <span class="phb-key-i">c</span> caught &middot; <span class="phb-key-i">st</span> stumped &middot; <span class="phb-key-i">ro</span> run out</div>';
        })
        .catch(function () { /* keep placeholder */ });
    },

    // ---- Team selections: featured latest + all grouped by division ----
    teamSelections: function (sel) {
      var list = (D().teamSelections || []).slice();
      if (!list.length) {
        set(sel, '<div class="empty-state"><div class="empty-ic"><i class="ti ti-clipboard-list"></i></div><h2>No team selections yet</h2><p>Announced XIs will appear here through the season.</p></div>');
        return;
      }
      var clubs = D().clubs || [];
      function clubOf(k){ for (var i=0;i<clubs.length;i++){ if (clubs[i].key===k) return clubs[i]; } return null; }
      function hx(h){ h=String(h||"").replace("#",""); return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)]; }
      function mix(a,b,t){ var A=hx(a),B=hx(b); return "#"+[0,1,2].map(function(i){ var v=Math.round(A[i]*t+B[i]*(1-t)); return ("0"+v.toString(16)).slice(-2); }).join(""); }
      function clubBg(club){
        var base="#0b1424";
        var cols=(club && club.colors && club.colors.length) ? club.colors : ["#142b50","#0a1830"];
        var c1=cols[0], c2=cols[1]||cols[0];
        var dB=mix(c2,base,0.22), dA=mix(c1,base,0.34), dC=mix(c1,base,0.46);
        return "linear-gradient(150deg,"+dB+" 0%,"+dA+" 70%,"+dC+" 100%)";
      }
      list.sort(function (a, b) { return (b.entered||"").localeCompare(a.entered||""); });
      var latest = list[0];

      function panel(t, isLatest) {
        var club = clubOf(t.club);
        var crest = (club && club.logo) ? club.logo : (t.club ? "/logos/" + String(t.club).toLowerCase().replace(/[^a-z0-9]/g, "") + ".webp" : "");
        var bg = clubBg(club);
        var rows = (t.players || []).map(function (p) {
          var tag = p.c ? '<span class="tsl-tag c">C</span>' : (p.wk ? '<span class="tsl-tag wk">WK</span>' : '');
          return '<div class="tsl-row"><span class="tsl-no">' + esc(p.n) + '</span>' +
                 '<span class="tsl-nm">' + esc(p.name) + '</span>' +
                 '<span class="tsl-role">' + esc(p.role || "") + '</span>' + tag + '</div>';
        }).join("");
        var statusCls = /announc/i.test(t.status || "") ? "ok" : "prov";
        return '<div class="tsl-panel" style="background:' + bg + '">' +
            (crest ? '<div class="tsl-crest"><img src="' + esc(crest) + '" alt=""></div>' : '') +
            (isLatest ? '<span class="tsl-kicker"><i class="ti ti-clock-hour-4" style="font-size:12px"></i> Latest selection</span>' : '') +
            '<div class="tsl-hd"><div class="tsl-hd-l">' +
              (crest ? '<span class="tsl-logo"><img src="' + esc(crest) + '" alt="" loading="lazy" onerror="this.parentNode.style.display=\'none\'"></span>' : '') +
              '<div>' +
              '<div class="tsl-name">' + esc(t.team) + '</div>' +
              '<div class="tsl-meta">' + esc(t.grade) + ' &middot; ' + esc(t.round) +
                (t.date ? ' &middot; ' + esc(t.date) : '') + (t.venue ? ' &middot; ' + esc(t.venue) : '') + '</div></div></div>' +
              (t.status ? '<span class="tsl-status ' + statusCls + '">' + (statusCls === "ok" ? '<i class="ti ti-check" style="font-size:12px"></i> ' : '') + esc(t.status) + '</span>' : '') +
            '</div>' +
            '<div class="tsl-grid">' + rows + '</div>' +
          '</div>';
      }

      function rank(g){ if (/premier/i.test(g)) return 0; var m = /division\s*(\d+)/i.exec(g||""); return m ? parseInt(m[1],10) : 900; }
      var rest = list.slice(1);
      var buckets = {}, seen = [];
      rest.forEach(function (t) { var g = t.grade || "Other"; if (!buckets[g]) { buckets[g] = []; seen.push(g); } buckets[g].push(t); });
      seen.sort(function (a, b) { var ra = rank(a), rb = rank(b); return ra !== rb ? ra - rb : a.localeCompare(b); });
      var divs = seen.map(function (g) {
        var items = buckets[g];
        return '<section class="mc-division"><div class="mc-division-hd"><span class="mc-division-nm">' + esc(g) + '</span>' +
          '<span class="mc-division-ct">' + items.length + (items.length === 1 ? ' team' : ' teams') + '</span></div>' +
          '<div class="tsl-list">' + items.map(function (t) { return panel(t, false); }).join("") + '</div></section>';
      }).join("");

      var html = '<div class="section-block">' + panel(latest, true) + '</div>';
      if (rest.length) {
        html += '<div class="section-block"><div class="block-hed">All Selections by Division</div>' +
                '<div class="block-sub">Every announced and provisional XI, grouped by grade.</div>' +
                '<div class="mc-divisions">' + divs + '</div></div>';
      }
      set(sel, html);
    },

    // ---- a single section page's links (juniors/seniors/veterans/womens) ----
    sectionLinks: function (sectionKey, sel) {
      var _all = (D().sections || {});
      var s = _all[sectionKey];
      if (s && s.inherit && _all[s.inherit]) {
        var _b = _all[s.inherit], _m = {};
        Object.keys(_b).forEach(function (k) { _m[k] = _b[k]; });
        Object.keys(s).forEach(function (k) { _m[k] = s[k]; });
        s = _m;
      } if (!s) return;
      var tiles = [];
      function tile(label, url, icon, item){
        if (!url) return;
        var blank = item && item.blank;
        var internal = item && item.internal;
        var href = blank
          ? ('/placeholder?title=' + encodeURIComponent(label))
          : esc(url);
        var attrs = (blank || internal) ? '' : ' target="_blank" rel="noopener"';
        tiles.push('<a class="tile" href="' + href + '"' + attrs + '>' +
          '<div class="tile-ic"><i class="ti ' + (icon||"ti-link") + '"></i></div>' +
          '<div><div class="tile-tt">' + esc(label) + flag(item) + '</div></div>' +
          '<i class="ti ti-chevron-right"></i></a>');
      }
      if (s.committee)     tile(s.committee.label, s.committee.url, "ti-users", s.committee);
      // Per-section document bank: prefer an explicit s.docList; otherwise pull the
      // real downloadable files straight from D().documents by category, so each
      // section shows its own downloadable docs instead of bouncing to rdca.com.
      var DOC_CATS = { seniors:["Seniors","Forms & Rules","Annual Reports"], seniorMen:["Seniors","Forms & Rules","Annual Reports"],
                       veterans:["Veterans"], womens:["Women's"], seniorWomen:["Women's"],
                       juniors:["Juniors"], juniorBoys:["Juniors"], juniorGirls:["Juniors"] };
      var autoDocs = (D().documents || []).filter(function (d) {
        return (DOC_CATS[sectionKey] || []).indexOf(d.cat) >= 0;
      });
      var docList = (s.docList && s.docList.length) ? s.docList : autoDocs;
      // Code of Conduct documents temporarily hidden sitewide (Carson, Nov 2026).
      docList = docList.filter(function (d) { return !/code of conduct/i.test(d.title || ""); });
      if (docList.length) {
        docList.forEach(function (d) {
          var local = /^\/docs\//.test(d.url);
          var attrs = local ? ' download' : ' target="_blank" rel="noopener"';
          var icon = d.icon || "ti-file-text";
          var rightIcon = local ? "ti-download" : "ti-download";
          tiles.push('<a class="tile" href="' + esc(d.url) + '"' + attrs + '>' +
            '<div class="tile-ic"><i class="ti ' + icon + '"></i></div>' +
            '<div><div class="tile-tt">' + esc(d.title) + flag(d) + '</div>' +
            (d.cat ? '<div class="tile-tx">' + esc(d.cat) + '</div>' : '') + '</div>' +
            '<i class="ti ' + rightIcon + '" style="margin-left:auto;color:var(--muted)"></i></a>');
        });
      } else if (s.documents) {
        tile(s.documents.label, s.documents.url, "ti-folder", s.documents);
      }
      (s.links || []).forEach(function (l){ tile(l.label, l.url, "ti-link", l); });
      (s.repTeams || []).forEach(function (r){ tile(r.label, r.url, "ti-shield-half-filled", r); });
      set(sel, tiles.join(""));
    },
    events: function (sel) {
      var evs = D().events || [];
      var html = evs.map(function (e) {
        var img = e.image
          ? "background-image:url('" + esc(e.image) + "')"
          : "background:linear-gradient(135deg,var(--navy),var(--navy3))";
        return '<a class="ev-card" href="/event?event=' + encodeURIComponent(e.slug) + '">' +
            '<div class="ev-img" style="' + img + '"><div class="ev-img-ov"></div>' +
              '<div class="ev-meta">' +
                '<span class="ev-date"><b>' + esc(e.day) + '</b>' + esc(e.month) + '</span>' +
                '<span class="ev-cat">' + esc(e.category) + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="ev-body">' +
              '<div class="ev-title">' + esc(e.title) + flag(e) + '</div>' +
              '<div class="ev-venue"><i class="ti ti-map-pin"></i> ' + esc(e.venue) + '</div>' +
              (e.time ? '<div class="ev-venue"><i class="ti ti-clock"></i> ' + esc(e.time) + '</div>' : '') +
            '</div>' +
          '</a>';
      }).join("");
      set(sel, '<div class="ev-grid">' + (html || '<p class="muted-note">No upcoming events listed.</p>') + '</div>');
    }
  };

  window.RDCA.render = R;
})();

/* ---- Hall of Fame / Life Member interactions ---- */
(function () {
  document.addEventListener("click", function (e) {
    var t = e.target.closest(".hof-tab");
    if (t) {
      var box = t.parentNode.parentNode;
      box.querySelectorAll(".hof-tab").forEach(function (x) { x.classList.remove("active"); });
      box.querySelectorAll(".hof-pane").forEach(function (x) { x.classList.remove("active"); });
      t.classList.add("active");
      var p = document.getElementById(t.getAttribute("data-hof"));
      if (p) p.classList.add("active");
      return;
    }
    var cx = e.target.closest(".hof-close");
    if (cx) {
      var crow = cx.closest(".hof-bio");
      if (crow) {
        crow.classList.remove("open");
        var cn = document.querySelector('.hof-name[data-bio="' + crow.id + '"]');
        if (cn) { cn.classList.remove("on"); cn.scrollIntoView({ block: "nearest" }); }
      }
      return;
    }
    var n = e.target.closest(".hof-name");
    if (n) {
      var row = document.getElementById(n.getAttribute("data-bio"));
      if (!row) return;
      var open = row.classList.contains("open");
      var tbl = n.closest("table");
      if (tbl) tbl.querySelectorAll(".hof-bio.open").forEach(function (r) { r.classList.remove("open"); });
      if (tbl) tbl.querySelectorAll(".hof-name.on").forEach(function (b) { b.classList.remove("on"); });
      if (!open) {
        row.classList.add("open"); n.classList.add("on");
        var inb = row.querySelector(".hof-bio-in");
        if (inb && !inb.querySelector(".hof-close")) {
          inb.insertAdjacentHTML("beforeend", '<button type="button" class="hof-close" aria-label="Close write-up"><i class="ti ti-x"></i></button>');
        }
      }
    }
  });
})();

/* ---- Documents search ---- */
(function () {
  document.addEventListener("input", function (e) {
    if (!e.target || e.target.id !== "doc-q") return;
    var q = (e.target.value || "").trim().toLowerCase();
    var wrap = e.target.closest(".doc-search").parentNode;
    var count = wrap.querySelector("#doc-count");
    var clear = wrap.querySelector(".doc-clear");
    var folder = wrap.querySelector(".folder");
    if (clear) clear.hidden = !q;
    var items = wrap.querySelectorAll(".doc-item");
    if (!q) {
      items.forEach(function (it) { it.hidden = false; });
      folder.classList.remove("searching");
      if (count) count.hidden = true;
      return;
    }
    folder.classList.add("searching");
    var n = 0;
    items.forEach(function (it) {
      var t = (it.textContent || "").toLowerCase();
      var hit = t.indexOf(q) > -1;
      it.hidden = !hit;
      if (hit) n++;
    });
    if (count) {
      count.hidden = false;
      count.textContent = n + (n === 1 ? " document matches " : " documents match ") + '"' + e.target.value.trim() + '"';
    }
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".doc-clear");
    if (!b) return;
    var input = b.parentNode.querySelector("#doc-q");
    if (input) { input.value = ""; input.dispatchEvent(new Event("input", { bubbles: true })); input.focus(); }
  });
  // Match Centre grade filter: show only the chosen grade's division (or all).
  document.addEventListener("change", function (e) {
    var sel = e.target.closest(".mc-grade-select");
    if (!sel) return;
    var want = sel.value;
    var scope = sel.closest("#mc-mount, .mc-divisions, main") || document;
    scope.querySelectorAll(".mc-division").forEach(function (d) {
      d.hidden = want ? (d.getAttribute("data-grade") !== want) : false;
    });
  });
})();
