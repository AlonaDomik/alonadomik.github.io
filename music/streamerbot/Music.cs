// Музика зграї: замовлення треків командою й редімкою. Шукає на YouTube, веде чергу, передає треки в оверлей в OBS.
//
// Куди вставляти: Streamer.bot → Actions → екшен «Музика зграї» →
// Sub-Actions → Add → Core → C# → Execute C# Code → видали приклад, встав увесь цей код.
// На вкладці References додай System.dll (як в екшені з донатами) → Save and Compile.
//
// Ключ YouTube: Streamer.bot → глобальна змінна (Persisted)  yt_api_key  = твій ключ YouTube Data API v3.
// У цей код ключ не вписуй: файл лежить на сайті у відкритому доступі.
//
// Тригери цього екшена (усі в одному екшені):
//   Core → Commands → Command Triggered → команда «Музика» (усі рядки зі списку нижче в одній команді)
//   Twitch → Channel Reward → Reward Redemption → твоя редімка
//   OBS Studio → Streaming Started          (вмикає фонову музику)
//   OBS Studio → Streaming Stopped          (зупиняє музику й очищає чергу)
//   Core → Timed Actions → раз на 10 секунд  (лише якщо пульт з'єднано з OBS; див. readme.txt)
//
// Команди:
//   !sr назва або посилання  (або !трек)  — замовити
//   !пісня       — що зараз грає
//   !треки       — що далі в черзі
//   !прибрати    — забрати свій останній трек із черги
//   !скіп        — далі: модератори будь-який трек, глядач лише свій
//   !пауза, !грай, !гучність 40, !безмузики (зупинити й очистити чергу) — модератори
//
// Редімку треба створити саме в Streamer.bot (Platforms → Twitch → Channel Point Rewards), інакше Twitch не дасть
// повернути бали за помилкове замовлення. У ній: «Require Viewer to Enter Text» увімкнено, «Skip Reward Requests Queue» вимкнено.

using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

public class CPHInline
{
    // ---------- налаштування ----------
    private const int MaxQueue = 10;             // скільки треків може чекати
    private const int PerUser = 2;               // скільки треків одного глядача може бути в черзі за команду (редімки не рахуються)
    private const int MaxMinutes = 8;            // найдовший трек, хвилин
    private const bool RewardFirst = true;       // треки за редімку стають попереду замовлених командою
    private const string Region = "UA";          // країна, для якої перевіряємо доступність відео
    private const int ObsConnection = 0;         // номер підключення OBS у Streamer.bot: 0 — основне

    // Слова, з якими трек не приймається (назва відео або канал). Малими літерами, через кому.
    private static readonly string[] BlockWords = new string[] { };

    private const string StateVar = "music_state", KeyVar = "yt_api_key", Slot = "alona_music";
    private static readonly object Gate = new object();

    private class Track
    {
        public string r, id, t, a, u, l;   // замовлення, відео, назва, виконавець, нік, логін
        public int d, w;                   // секунди; 1 — за редімку
        public long at;                    // коли замовлено
        public JArray alt;
    }

    // q[0] — те, що грає зараз; s — коли воно почалось; p — коли поставили на паузу (0 — грає)
    private class State
    {
        public List<Track> q = new List<Track>();
        public long s, p, fail;
        public string bg = "";
        public bool closed;            // замовлення закрито з пульта
    }

    private class Oops : Exception { public Oops(string m) : base(m) { } }

    public bool Execute()
    {
        string ev = CPH.GetEventType().ToString();
        // Спільний чат: реагуємо лише на свій канал.
        if (Flag("fromSharedChat") || Flag("isFromSharedChatGuest")) return true;

        lock (Gate)
        {
            State st = Load();
            string redemption = Arg("redemptionId"), cmd = Arg("command").ToLowerInvariant();

            if (redemption.Length > 0) Order(st, true);
            else if (cmd.Length > 0) Command(st, cmd);
            else if (ev == "ObsStreamingStarted") { if (Emit(New("play")) && st.p > 0) { st.s += Now() - st.p; st.p = 0; } }
            else if (ev == "ObsStreamingStopped") { Emit(New("clear", "bg", 0)); st = new State { fail = st.fail }; }
            Store(st);
        }
        return true;
    }

    // ---------- команди ----------
    private void Command(State st, string cmd)
    {
        string login = Login();
        bool mod = Flag("isModerator") || Flag("isBroadcaster") || (login.Length > 0 && login == Arg("broadcastUserName").ToLowerInvariant());

        switch (cmd)
        {
            case "!sr":
            case "!трек": Order(st, false); return;

            case "!пісня":
                if (st.q.Count > 0) Say("Зараз грає " + Name(st.q[0]) + (string.IsNullOrEmpty(st.q[0].u) ? "" : ", трек від " + st.q[0].u) + ".");
                else Say(st.bg.Length > 0 ? "Зараз грає " + st.bg + "." : "Зараз нічого не грає. Замов трек: !sr назва або посилання.");
                return;

            case "!треки":
                if (st.q.Count < 2) { Say("Черга вільна. Замов трек: !sr назва або посилання."); return; }
                StringBuilder sb = new StringBuilder("Далі в черзі: ");
                for (int i = 1; i < st.q.Count && i <= 5; i++) sb.Append(i > 1 ? ", " : "").Append(i).Append(") ").Append(Name(st.q[i]));
                if (st.q.Count > 6) sb.Append(" і ще ").Append(st.q.Count - 6);
                Say(sb.Append(".").ToString());
                return;

            case "!прибрати":
                for (int i = st.q.Count - 1; i > 0; i--)
                {
                    if (st.q[i].l != login) continue;
                    Track t = st.q[i];
                    if (!Emit(New("del", "r", t.r))) { Tell("музика зараз недоступна."); return; }
                    st.q.RemoveAt(i);
                    Tell("прибираю з черги " + Name(t) + ".");
                    return;
                }
                Tell("твоїх треків у черзі немає.");
                return;

            case "!скіп":
                if (st.q.Count > 0 && !mod && st.q[0].l != login) { Tell("пропустити можна лише свій трек."); return; }
                if (st.q.Count == 0 && !mod) return;
                if (!Emit(New("skip"))) { Tell("музика зараз недоступна."); return; }
                if (st.q.Count > 0) st.q.RemoveAt(0);
                st.s = Now(); st.p = 0;
                return;
        }

        if (!mod) return;
        switch (cmd)
        {
            case "!пауза": if (Emit(New("pause")) && st.p == 0) st.p = Now(); return;
            case "!грай": if (Emit(New("play")) && st.p > 0) { st.s += Now() - st.p; st.p = 0; } return;
            case "!гучність":
                int v;
                if (!int.TryParse(Arg("rawInput").Trim(' ', '%'), out v) || v < 0 || v > 100) { Tell("напиши число від 0 до 100, наприклад !гучність 40."); return; }
                Emit(New("vol", "v", v));
                return;
            case "!безмузики": if (Emit(New("clear", "bg", 0))) { st.q.Clear(); st.p = 0; } return;
        }
    }

    // ---------- замовлення ----------
    private void Order(State st, bool reward)
    {
        try
        {
            string text = Regex.Replace(Arg("rawInput"), "\\s+", " ").Trim();
            text = Regex.Replace(text, "^!\\S+\\s*", ""); // хтось напише «!sr назва» прямо в редімку
            string login = Login();
            if (text.Length == 0) throw new Oops("напиши після команди назву пісні або посилання з YouTube: !sr назва.");
            if (!CPH.ObsIsConnected(ObsConnection)) throw new Oops("музика зараз недоступна, спробуй трохи згодом.");
            if (st.closed) throw new Oops("замовлення зараз закриті. Відкриємо трохи згодом.");
            if (st.q.Count > MaxQueue) throw new Oops("черга повна (" + MaxQueue + " з " + MaxQueue + "). Спробуй, коли дограє поточний трек.");
            if (!reward)
            {
                int mine = 0;
                foreach (Track x in st.q) if (x.l == login && x.w == 0) mine++;
                if (mine >= PerUser) throw new Oops("у черзі вже є твої треки (" + mine + "). Коли якийсь дограє, замовляй ще.");
            }

            Track t = Find(text);
            foreach (Track x in st.q) if (x.id == t.id) throw new Oops(Name(t) + " уже є в черзі.");

            t.r = Guid.NewGuid().ToString("N").Substring(0, 10);
            t.u = Arg("user").Length > 0 ? Arg("user") : login;
            t.l = login;
            t.w = reward && RewardFirst ? 1 : 0;
            t.at = Now();

            JObject o = New("add");
            o["r"] = t.r; o["id"] = t.id; o["t"] = t.t; o["a"] = t.a; o["d"] = t.d; o["u"] = t.u; o["w"] = t.w; o["alt"] = t.alt; o["m"] = MaxQueue;
            if (!Emit(o)) throw new Oops("музика зараз недоступна, спробуй трохи згодом.");

            int at = st.q.Count;
            if (t.w == 1) for (int i = 1; i < st.q.Count; i++) if (st.q[i].w == 0) { at = i; break; }
            st.q.Insert(at, t);
            if (at == 0) { st.s = Now(); st.p = 0; }

            Tell(at == 0 ? "вмикаю " + Name(t) + "." : Name(t) + " у черзі, місце " + at + ".");
            if (reward) CPH.TwitchRedemptionFulfill(Arg("rewardId"), Arg("redemptionId"));
        }
        catch (Oops e)
        {
            string back = "";
            if (reward && CPH.TwitchRedemptionCancel(Arg("rewardId"), Arg("redemptionId"))) back = " Бали повернуто.";
            Tell(e.Message + back);
        }
        catch (Exception e)
        {
            CPH.LogError("[Музика] " + e);
            string back = "";
            if (reward && CPH.TwitchRedemptionCancel(Arg("rewardId"), Arg("redemptionId"))) back = " Бали повернуто.";
            Tell("щось пішло не так під час пошуку, спробуй ще раз." + back);
        }
    }

    // ---------- пошук на YouTube ----------
    private Track Find(string text)
    {
        Match url = Regex.Match(text, @"(?:https?://|www\.)\S+|\b(?:[\w-]+\.)*(?:youtube\.com|youtu\.be)/\S+", RegexOptions.IgnoreCase);
        if (!url.Success) return Search(text);

        if (!Regex.IsMatch(url.Value, @"^(?:https?://)?(?:[\w-]+\.)*(?:youtube\.com|youtube-nocookie\.com|youtu\.be)/", RegexOptions.IgnoreCase))
            throw new Oops("приймаю лише посилання з YouTube або назву пісні.");
        Match m = Regex.Match(url.Value, @"(?:youtu\.be/|[?&]v=|/(?:shorts|embed|live|v)/)([\w-]{11})(?![\w-])");
        if (!m.Success) throw new Oops("у цьому посиланні немає відео. Скопіюй посилання на сам трек, а не на канал чи плейлист.");

        JArray items = Videos(m.Groups[1].Value);
        if (items.Count == 0) throw new Oops("за цим посиланням нічого немає: відео видалене або приватне.");
        string why = Refuse(items[0]);
        if (why != null) throw new Oops(why);
        return Make(items[0]);
    }

    private Track Search(string text)
    {
        if (text.Length > 120) text = text.Substring(0, 120);
        string call = "search?part=snippet&type=video&videoEmbeddable=true&videoSyndicated=true&maxResults=8&regionCode=" + Region
            + "&fields=items(id/videoId)&q=" + Uri.EscapeDataString(text);
        // Спершу лише категорія «Музика», а якщо там порожньо — усі відео.
        JArray found = Items(Api(call + "&videoCategoryId=10"));
        if (found.Count == 0) found = Items(Api(call));

        List<string> ids = new List<string>();
        foreach (JToken i in found) { string id = (string)i.SelectToken("id.videoId"); if (!string.IsNullOrEmpty(id)) ids.Add(id); }
        string nothing = "нічого не знайшлося за запитом «" + text + "». Додай виконавця або встав посилання з YouTube.";
        if (ids.Count == 0) throw new Oops(nothing);

        Dictionary<string, JToken> by = new Dictionary<string, JToken>();
        foreach (JToken v in Videos(string.Join(",", ids.ToArray()))) by[(string)v["id"]] = v;

        Track best = null;
        string why = null;
        foreach (string id in ids)
        {
            if (!by.ContainsKey(id)) continue;
            string no = Refuse(by[id]);
            if (no != null) { if (why == null) why = no; continue; }
            Track t = Make(by[id]);
            if (best == null) { best = t; continue; }
            // Запасні варіанти: та сама пісня з іншого каналу, якщо перше відео відмовиться грати в оверлеї.
            string title = (string)by[id].SelectToken("snippet.title") ?? "";
            if (best.alt.Count < 3 && title.IndexOf(best.t, StringComparison.OrdinalIgnoreCase) >= 0)
            {
                JObject a = new JObject();
                a["id"] = t.id; a["t"] = t.t; a["a"] = t.a; a["d"] = t.d;
                best.alt.Add(a);
            }
        }
        if (best == null) throw new Oops(why ?? nothing);
        return best;
    }

    // Чому це відео не підходить; null — підходить.
    private static string Refuse(JToken v)
    {
        string title = "«" + Short((string)v.SelectToken("snippet.title") ?? "", 60) + "»";
        string live = (string)v.SelectToken("snippet.liveBroadcastContent") ?? "none";
        if (live != "none") return title + " — це пряма трансляція, такі не приймаю.";

        JToken emb = v.SelectToken("status.embeddable");
        if (emb != null && !(bool)emb) return title + " не можна програвати поза YouTube, так вирішив автор. Спробуй інше відео з цією піснею.";
        if ((string)v.SelectToken("contentDetails.contentRating.ytRating") == "ytAgeRestricted") return title + " має обмеження 18+, YouTube не дає його вмикати в оверлеї.";

        JArray only = v.SelectToken("contentDetails.regionRestriction.allowed") as JArray, not = v.SelectToken("contentDetails.regionRestriction.blocked") as JArray;
        if ((only != null && !Has(only, Region)) || (not != null && Has(not, Region))) return title + " недоступне в Україні.";

        int d = Seconds((string)v.SelectToken("contentDetails.duration"));
        if (d <= 0) return title + " ще не готове до перегляду.";
        if (d > MaxMinutes * 60) return title + " триває " + Clock(d) + ", а можна до " + MaxMinutes + ":00.";

        string all = (title + " " + (string)v.SelectToken("snippet.channelTitle")).ToLowerInvariant();
        foreach (string w in BlockWords) if (w.Trim().Length > 0 && all.Contains(w.Trim().ToLowerInvariant())) return "цей трек на стрімі не вмикаємо.";
        return null;
    }

    private static Track Make(JToken v)
    {
        string raw = ((string)v.SelectToken("snippet.title") ?? "").Trim(), channel = ((string)v.SelectToken("snippet.channelTitle") ?? "").Trim();
        Track t = new Track { id = (string)v["id"], d = Seconds((string)v.SelectToken("contentDetails.duration")), alt = new JArray() };

        // Прибираємо «(Official Video)» і подібне, далі ділимо «Виконавець - Назва».
        string s = Regex.Replace(raw, @"[(\[][^)\]]*(official|video|audio|lyric|visuali[sz]er|офіційн|кліп|прем.?єра|\bHD\b|\b4K\b|\bMV\b)[^)\]]*[)\]]", "", RegexOptions.IgnoreCase);
        s = Regex.Replace(Regex.Replace(s, @"\s*\|.*$", ""), @"\s+", " ").Trim();
        if (s.Length == 0) s = raw;
        Match m = Regex.Match(s, @"^(.+?)\s+[-–—]\s+(.+)$");
        if (m.Success && !channel.EndsWith(" - Topic")) { t.a = m.Groups[1].Value; t.t = m.Groups[2].Value; }
        else { t.t = s; t.a = Regex.Replace(channel, @" - Topic$|VEVO$", ""); }
        return t;
    }

    private JArray Videos(string ids)
    {
        return Items(Api("videos?part=snippet,contentDetails,status&id=" + Uri.EscapeDataString(ids)
            + "&fields=items(id,snippet(title,channelTitle,liveBroadcastContent),contentDetails(duration,contentRating,regionRestriction),status(embeddable))"));
    }

    private static JArray Items(JObject o) { return o["items"] as JArray ?? new JArray(); }

    private JObject Api(string path)
    {
        string key = (CPH.GetGlobalVar<string>(KeyVar, true) ?? "").Trim();
        if (key.Length == 0)
        {
            CPH.LogWarn("[Музика] Немає глобальної змінної " + KeyVar + " з ключем YouTube Data API.");
            throw new Oops("замовлення ще не налаштовані: бракує ключа YouTube.");
        }
        try
        {
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
            HttpWebRequest rq = (HttpWebRequest)WebRequest.Create("https://www.googleapis.com/youtube/v3/" + path + "&key=" + Uri.EscapeDataString(key));
            rq.Timeout = 8000;
            rq.ReadWriteTimeout = 8000;
            using (WebResponse rs = rq.GetResponse())
            using (StreamReader rd = new StreamReader(rs.GetResponseStream(), Encoding.UTF8)) return JObject.Parse(rd.ReadToEnd());
        }
        catch (WebException e)
        {
            string body = "";
            try { if (e.Response != null) using (StreamReader rd = new StreamReader(e.Response.GetResponseStream(), Encoding.UTF8)) body = rd.ReadToEnd(); } catch (Exception) { }
            CPH.LogWarn("[Музика] YouTube: " + e.Message + " " + Short(body.Replace("\n", " "), 400));
            string low = body.ToLowerInvariant();
            if (low.Contains("quotaexceeded") || low.Contains("ratelimitexceeded") || low.Contains("resource_exhausted"))
                throw new Oops(path.StartsWith("search") ? "пошук за назвою на сьогодні вичерпано. Встав посилання з YouTube, воно спрацює." : "YouTube на сьогодні вичерпав ліміт запитів.");
            if (low.Contains("api key") || low.Contains("accessnotconfigured") || low.Contains("keyinvalid"))
                throw new Oops("YouTube не прийняв ключ, замовлення поки не працюють.");
            throw new Oops("YouTube зараз не відповідає, спробуй за хвилину.");
        }
    }

    // ---------- стан черги ----------
    private State Load()
    {
        State st = null;
        try { st = JsonConvert.DeserializeObject<State>(CPH.GetGlobalVar<string>(StateVar, true) ?? ""); } catch (Exception) { }
        if (st == null) st = new State();
        if (st.q == null) st.q = new List<Track>();
        st.bg = ""; st.closed = false;
        if (Exact(st)) return st;

        // Точних даних від оверлея немає: рахуємо за тривалістю треків (3 секунди на завантаження кожного).
        long now = st.p > 0 ? st.p : Now();
        while (st.q.Count > 0 && now >= st.s + (st.q[0].d + 3) * 1000L) { st.s += (st.q[0].d + 3) * 1000L; st.q.RemoveAt(0); }
        return st;
    }

    // Коли пульт з'єднано з OBS, оверлей кладе свій стан у пам'ять OBS. Читаємо його: що справді грає, який порядок
    // після змін із пульта, чи відкриті замовлення і які треки не відкрились.
    private bool Exact(State st)
    {
        try
        {
            if (!CPH.ObsIsConnected(ObsConnection)) return false;
            JObject rq = new JObject();
            rq["realm"] = "OBS_WEBSOCKET_DATA_REALM_PROFILE";
            rq["slotName"] = Slot;
            string raw = CPH.ObsSendRaw("GetPersistentData", rq.ToString(Formatting.None), ObsConnection);
            if (string.IsNullOrWhiteSpace(raw)) return false;
            JObject v = JObject.Parse(raw)["slotValue"] as JObject;
            long now = Now();
            if (v == null || Math.Abs(now - (long)v["ts"]) > 60000) return false;

            JArray items = v["items"] as JArray;
            if (items == null) return false;
            JObject cur = v["cur"] as JObject;
            st.bg = (string)v["bg"] ?? "";

            List<Track> q = new List<Track>();
            if (cur != null) q.Add(Known(st, cur));
            // Грає фон, вибраний із пульта, а замовлення чекають: перше місце займає він.
            else if (items.Count > 0) q.Add(new Track { r = "bg", id = "", t = st.bg, a = "", u = "", l = "", alt = new JArray() });
            foreach (JToken i in items) q.Add(Known(st, i));
            // Щойно замовлене оверлей міг ще не встигнути показати у своєму стані.
            foreach (Track t in st.q)
            {
                bool there = false;
                foreach (Track x in q) if (x.r == t.r) { there = true; break; }
                if (!there && t.r != "bg" && t.at > (long)v["ts"] - 3000 && now - t.at < 20000) q.Add(t);
            }
            st.q = q;
            if (cur != null) st.s = now - (long)cur["pos"] * 1000;
            st.p = (bool)v["paused"] ? now : 0;
            st.closed = v["open"] != null && !(bool)v["open"];

            foreach (JToken f in (JArray)v["fails"])
            {
                long n = (long)f["n"];
                if (n <= st.fail) continue;
                st.fail = n;
                CPH.SendMessage("@" + (string)f["u"] + ", «" + (string)f["t"] + "» " + ((string)f["why"] == "embed"
                    ? "не грає поза YouTube, так вирішив правовласник. Спробуй інше відео з цією піснею."
                    : "не завантажилось, тому пропускаю. Спробуй інше відео з цією піснею."), true);
            }
            return true;
        }
        catch (Exception e) { CPH.LogDebug("[Музика] Стан оверлея не прочитано: " + e.Message); return false; }
    }

    // Трек зі стану оверлея: беремо свій запис, а якщо його додано з пульта — створюємо.
    private static Track Known(State st, JToken i)
    {
        string r = (string)i["r"];
        foreach (Track t in st.q) if (t.r == r) return t;
        return new Track { r = r, id = (string)i["id"] ?? "", t = (string)i["t"] ?? "", a = (string)i["a"] ?? "", u = (string)i["u"] ?? "", l = "", d = (int)(i["d"] ?? 0), w = (int)(i["w"] ?? 0), alt = new JArray() };
    }

    private void Store(State st) { CPH.SetGlobalVar(StateVar, JsonConvert.SerializeObject(st), true); }

    // ---------- відправлення в OBS ----------
    private bool Emit(JObject data)
    {
        try
        {
            if (!CPH.ObsIsConnected(ObsConnection)) return false;
            JObject inner = new JObject();
            inner["event_name"] = "alona-music";
            inner["event_data"] = data;
            JObject rq = new JObject();
            rq["vendorName"] = "obs-browser";
            rq["requestType"] = "emit_event";
            rq["requestData"] = inner;
            CPH.ObsSendRaw("CallVendorRequest", rq.ToString(Formatting.None), ObsConnection);
            return true;
        }
        catch (Exception e)
        {
            CPH.LogWarn("[Музика] Не вдалося передати подію в OBS: " + e.Message);
            return false;
        }
    }

    private static JObject New(string kind) { JObject o = new JObject(); o["k"] = kind; return o; }
    private static JObject New(string kind, string key, JToken value) { JObject o = New(kind); o[key] = value; return o; }

    // ---------- дрібниці ----------
    private void Say(string m) { CPH.SendMessage(Short(m, 480), true); }
    private void Tell(string m) { string u = Arg("user"); Say(u.Length > 0 ? "@" + u + ", " + m : m); }
    private static string Name(Track t) { return "«" + Short(t.t, 60) + "»" + (string.IsNullOrEmpty(t.a) ? "" : " (" + Short(t.a, 40) + ")"); }
    private static string Short(string s, int n) { return s.Length <= n ? s : s.Substring(0, n - 1).TrimEnd() + "…"; }
    private static string Clock(int d) { return d >= 3600 ? d / 3600 + ":" + (d / 60 % 60).ToString("00") + ":" + (d % 60).ToString("00") : d / 60 + ":" + (d % 60).ToString("00"); }
    private static bool Has(JArray a, string s) { foreach (JToken t in a) if ((string)t == s) return true; return false; }
    private static long Now() { return DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(); }

    private static int Seconds(string iso)
    {
        Match m = Regex.Match(iso ?? "", @"^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$");
        if (!m.Success) return 0;
        int[] k = new int[] { 86400, 3600, 60, 1 };
        int s = 0;
        for (int i = 0; i < 4; i++) if (m.Groups[i + 1].Success) s += int.Parse(m.Groups[i + 1].Value) * k[i];
        return s;
    }

    private string Login()
    {
        string l = Arg("userName");
        return (l.Length > 0 ? l : Arg("user")).ToLowerInvariant();
    }

    private string Arg(string key)
    {
        object v;
        if (!args.TryGetValue(key, out v) || v == null) return "";
        return v.ToString().Trim();
    }

    private bool Flag(string key) { return Arg(key).ToLowerInvariant() == "true"; }
}
