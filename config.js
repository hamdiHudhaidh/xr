/* Shared settings for /in, /admin, /clicker, /kpi and /fares.
   XR_API is the Cloudflare Worker that stores teams and assignments.
   Set it to the deployed workers.dev URL, e.g. https://xr-admin-api.<subdomain>.workers.dev */
(function () {
  var API = "https://xr-admin-api.hamdisameer.workers.dev";
  var q = new URLSearchParams(location.search).get("api");
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (q && local) API = q; // test override, only when served locally
  window.XR_API = API.replace(/\/+$/, "");
  window.XR_SESSIONS = [
    ["16:15", "16:45"], ["17:30", "18:00"], ["18:30", "19:00"], ["19:15", "19:45"],
    ["20:00", "20:30"], ["20:45", "21:15"], ["21:30", "22:00"], ["22:15", "22:45"]
  ];
  window.XR_FIRST_DAY = "2026-11-12";
  window.XR_LAST_DAY = "2026-11-28";
  /* Extra live days outside the 12–28 Nov window (do not fill the gap). */
  window.XR_EXTRA_DAYS = ["2026-12-06"];
  window.XR_eventDays = function () {
    var a = window.XR_FIRST_DAY || "2026-11-12";
    var b = window.XR_LAST_DAY || "2026-11-28";
    var out = [];
    var d = a;
    while (d <= b) {
      out.push(d);
      var dt = new Date(d + "T12:00:00Z");
      dt.setUTCDate(dt.getUTCDate() + 1);
      d = dt.toISOString().slice(0, 10);
    }
    var extra = window.XR_EXTRA_DAYS || [];
    for (var i = 0; i < extra.length; i++) {
      var ymd = extra[i];
      if (typeof ymd === "string" && /^\d{4}-\d{2}-\d{2}$/.test(ymd) && out.indexOf(ymd) < 0) out.push(ymd);
    }
    out.sort();
    return out;
  };
  window.XR_inEvent = function (ymd) {
    return window.XR_eventDays().indexOf(ymd) >= 0;
  };
  /* Resolve the team and people for one date + session from the stored data.
     data = { teams:[{id,name,people:[]}], daily:{ "1":teamId,... },
              days:{ "YYYY-MM-DD": { "1": teamId | "" } }, swaps:{ "YYYY-MM-DD|1": [{from,to}] },
              offDays:{ "YYYY-MM-DD": ["Name", ...] },
              creativeTech:{ "YYYY-MM-DD": "Name" },
              numbers:{ "YYYY-MM-DD": { "1": {participants, engagement} } },
              runAt: "nonce from Admin Run now",
              autoRun: "true to run the 5s on / 5s off cycle" } */
  window.XR_isOff = function (data, ymd, name) {
    name = String(name || "").trim();
    if (!name) return false;
    var list = ((data || {}).offDays || {})[ymd] || [];
    return list.indexOf(name) >= 0;
  };
  window.XR_creativeTech = function (data, ymd) {
    var v = ((data || {}).creativeTech || {})[ymd];
    return typeof v === "string" && v.trim() ? v.trim() : "";
  };
  window.XR_resolve = function (data, ymd, s) {
    data = data || {};
    var key = String(s);
    var day = (data.days || {})[ymd] || {};
    var overridden = Object.prototype.hasOwnProperty.call(day, key);
    var teamId = overridden ? day[key] : ((data.daily || {})[key] || "");
    var team = (data.teams || []).find(function (t) { return t.id === teamId; }) || null;
    var swaps = ((data.swaps || {})[ymd + "|" + key] || []).filter(function (w) {
      return team && team.people.indexOf(w.from) >= 0;
    });
    var people = team ? team.people.map(function (p) {
      var w = swaps.find(function (x) { return x.from === p; });
      if (w) {
        if (window.XR_isOff(data, ymd, w.to)) {
          return { name: "", vacant: true, swappedFrom: p, reservedFor: p };
        }
        return { name: w.to, swappedFrom: p };
      }
      if (window.XR_isOff(data, ymd, p)) {
        return { name: "", vacant: true, reservedFor: p };
      }
      return { name: p };
    }) : [];
    return { team: team, overridden: overridden, swaps: swaps, people: people };
  };
})();
