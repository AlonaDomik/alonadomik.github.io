// Ялинка й гірлянда зграї: передає події з Twitch в обидва оверлеї в OBS.
// Фолов, рейд, перше повідомлення на каналі, смерть і сніг показує лише гірлянда, ялинка їх пропускає.
//
// Куди вставляти: Streamer.bot → Actions → екшен «Ялинка зграї: події» →
// Sub-Actions → Add → Core → C# → Execute C# Code → видали приклад, встав увесь цей код → Save and Compile.
//
// Тригери цього екшена (усі в одному екшені):
//   Twitch → Chat → Chat Message
//   Twitch → Chat → Watch Streak
//   Twitch → Chat → Cheer
//   Twitch → Subscriptions → Gift Subscription
//   Twitch → Subscriptions → Gift Bomb
//   Twitch → Channel → Follow              (для гірлянди)
//   Twitch → Raid → Raid                   (для гірлянди)
//   Twitch → Channel Reward → Reward Redemption → обрати нагороду «Повісити шарик»
//   OBS Studio → Streaming Started
//   OBS Studio → Streaming Stopped
//   Core → Commands → Command Triggered → !ялинка
//
// Донати сюди додавати не треба: оверлей сам чує їх від донат-цілі (подія alona-goal).
//
// Команда для модераторів:
//   !ялинка донат 500 Нік    — повісити прикрасу за донат
//   !ялинка бітси 500 Нік    — кришталь за бітси
//   !ялинка сабки 5 Нік      — подарункові сабки
//   !ялинка стрік 25 Нік     — пряник за стрік
//   !ялинка апельсин Нік     — апельсинова скибочка
//   !ялинка вогник Нік       — запалити вогник
//   !ялинка шарик Нік        — шарик з аватаркою глядача (без ніка — з твоєю)
//   !ялинка зняти Нік        — зняти шарик цього глядача
//   !ялинка засвітись        — запалити всю ялинку
//   !ялинка чисто            — зняти всі прикраси й погасити вогники
//   !ялинка відлік           — репетиція новорічного відліку на 20 секунд (справжній іде сам 31 грудня о 23:59)
//   !ялинка оновити          — перезавантажити джерела ялинки, гірлянди й завірюхи в OBS після оновлення на сайті
// Лише для гірлянди:
//   !ялинка фолов Нік        — сніжинка нового фоловера
//   !ялинка рейд 42 Нік      — світлова хвиля
//   !ялинка вперше Нік       — золотий вогник
//   !ялинка смерть           — гірлянда гасне й запалюється назад
//   !ялинка сніг             — струсити сніг з гілок
//   !ялинка трактор          — тракторець виїжджає зараз
//   !ялинка завірюха Нік     — завірюха на весь екран і великий снігоочисник

using System;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

public class CPHInline
{
    // Номер підключення OBS у Streamer.bot: 0 — основне.
    private const int ObsConnection = 0;

    // Боти, які не отримують вогників (логіни малими літерами). Можна дописати своїх.
    private static readonly string[] Bots = new string[]
    {
        "domikbotua", "streamelements", "streamlabs", "nightbot", "moobot", "fossabot", "wizebot", "sery_bot", "soundalerts"
    };

    public bool Execute()
    {
        string ev = CPH.GetEventType().ToString();

        if (ev == "ObsStreamingStarted") return Send(New("start"));
        if (ev == "ObsStreamingStopped") return Send(New("stop"));

        // Спільний чат: реагуємо лише на події свого каналу.
        if (Flag("fromSharedChat") || Flag("isFromSharedChatGuest")) return true;

        string nick = Arg("user");
        string login = Arg("userName").ToLowerInvariant();
        if (nick.Length == 0) nick = login;
        if (login.Length == 0) login = nick.ToLowerInvariant();

        if (ev == "TwitchFollow") return nick.Length == 0 ? true : Send(New("follow", nick, ""));

        if (ev == "TwitchRaid") return Send(New("raid", nick, Arg("viewers")));

        if (ev == "TwitchChatMessage")
        {
            // Повідомлення від самого Streamer.bot і від ботів не рахуємо.
            if (login.Length == 0 || Flag("internal") || Array.IndexOf(Bots, login) >= 0) return true;
            JObject o = New("chat");
            o["n"] = nick;
            o["id"] = login;
            o["c"] = Arg("color");
            string text = Arg("message");
            if (text.Length == 0) text = Arg("rawInput");
            // Службова команда не рахується як повідомлення в чаті.
            if (text.StartsWith("!ялинка", StringComparison.OrdinalIgnoreCase)) return true;
            if (text.ToLowerInvariant().Contains("засвітис")) o["z"] = 1;
            // Перше повідомлення цієї людини на каналі взагалі.
            if (Flag("firstMessage")) o["f"] = 1;
            return Send(o);
        }

        if (ev == "TwitchCheer")
        {
            bool anon = login.Length == 0 || login == "ananonymouscheerer";
            JObject o = New("bits", anon ? "Анонім" : nick, Arg("bits"));
            if (!anon)
            {
                o["id"] = login;
                o["c"] = Arg("color");
            }
            return Send(o);
        }

        if (ev == "TwitchWatchStreak") return Send(New("streak", nick, Arg("watchStreak")));

        if (ev == "TwitchGiftBomb") return Send(New("gift", Giver(nick), Arg("gifts")));

        if (ev == "TwitchGiftSub")
        {
            // Сабки з гіфт-бомби вже пораховані подією Gift Bomb.
            if (Flag("fromGiftBomb")) return true;
            return Send(New("gift", Giver(nick), "1"));
        }

        // Нагорода за бали каналу: шарик з аватаркою.
        if (ev == "TwitchRewardRedemption")
        {
            if (Arg("rewardId").Length == 0 || login.Length == 0) return true;
            bool ok = CPH.ObsIsConnected(ObsConnection) && Send(Face(nick, login, Avatar(Arg("userId"), "")));
            Close(ok);
            if (!ok) CPH.SendMessage("@" + nick + ", ялинка зараз не на зв'язку, бали повертаю. Спробуй трохи пізніше!", true);
            return true;
        }

        // Усе інше — команда !ялинка.
        if (Arg("command").Length > 0) return Command(nick, login);
        return true;
    }

    private bool Command(string nick, string login)
    {
        bool allowed = Flag("isModerator") || login == Arg("broadcastUserName").ToLowerInvariant();
        if (!allowed) return true;

        string[] w = Arg("rawInput").Split(new char[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
        // Якщо команда лишилась на початку тексту, прибираємо її.
        int s = w.Length > 0 && w[0].StartsWith("!") ? 1 : 0;
        string what = w.Length > s ? w[s].ToLowerInvariant() : "";
        string second = w.Length > s + 1 ? w[s + 1] : "";

        switch (what)
        {
            case "донат": return Send(New("donate", Name(w, s + 2, nick), Num(second, "100")));
            case "бітси": return Send(New("bits", Name(w, s + 2, nick), Num(second, "100")));
            case "сабки":
            case "сабка": return Send(New("gift", Name(w, s + 2, nick), Num(second, "1")));
            case "стрік": return Send(New("streak", Name(w, s + 2, nick), Num(second, "5")));
            case "апельсин": return Send(New("orange", Name(w, s + 1, nick), ""));
            case "вогник":
                JObject o = New("chat", Name(w, s + 1, nick), "");
                o["id"] = ((string)o["n"]).ToLowerInvariant();
                return Send(o);
            case "шарик":
            case "кулька":
                if (second.Length == 0) return Send(Face(nick, login, Avatar(Arg("userId"), login)));
                string target = second.TrimStart('@').ToLowerInvariant();
                return Send(Face(second.TrimStart('@'), target, Avatar("", target)));
            case "зняти": return Send(New("unface", Name(w, s + 1, nick), ""));
            case "фолов": return Send(New("follow", Name(w, s + 1, nick), ""));
            case "рейд": return Send(New("raid", Name(w, s + 2, nick), Num(second, "10")));
            case "вперше":
                JObject f = New("chat", Name(w, s + 1, nick), "");
                f["id"] = ((string)f["n"]).ToLowerInvariant();
                f["f"] = 1;
                return Send(f);
            case "смерть": return Send(New("death"));
            case "сніг": return Send(New("shake"));
            case "трактор": return Send(New("plow"));
            case "завірюха": return Send(New("storm", Name(w, s + 1, nick), ""));
            case "засвітись": return Send(New("party"));
            case "чисто": return Send(New("clear"));
            case "відлік": return Send(New("newyear", "", Num(second, "20")));
            case "оновити": return Refresh();
        }
        CPH.SendMessage("!ялинка: донат 500 Нік · бітси 500 Нік · сабки 5 Нік · стрік 25 Нік · апельсин Нік · вогник Нік · шарик Нік · зняти Нік · засвітись · чисто · відлік · оновити · гірлянда: фолов Нік · рейд 42 Нік · вперше Нік · смерть · сніг · трактор · завірюха Нік", true);
        return true;
    }

    // ---------- оновлення джерел ----------
    // Те саме, що кнопка «Оновити кеш поточної сторінки» у властивостях джерела «Браузер». Прикраси при цьому лишаються.
    private bool Refresh()
    {
        try
        {
            if (!CPH.ObsIsConnected(ObsConnection))
            {
                CPH.SendMessage("OBS зараз не на зв'язку зі Streamer.bot", true);
                return true;
            }
            JObject ask = new JObject();
            ask["inputKind"] = "browser_source";
            JArray inputs = JObject.Parse(CPH.ObsSendRaw("GetInputList", ask.ToString(Formatting.None), ObsConnection))["inputs"] as JArray;
            int n = 0;
            if (inputs != null) foreach (JToken input in inputs)
            {
                JObject one = new JObject();
                one["inputName"] = (string)input["inputName"];
                JObject settings = JObject.Parse(CPH.ObsSendRaw("GetInputSettings", one.ToString(Formatting.None), ObsConnection))["inputSettings"] as JObject;
                string url = settings == null ? "" : (string)settings["url"] ?? "";
                if (!url.Contains("/widgets/yalynka/") && !url.Contains("/widgets/girlyanda/")) continue;
                one["propertyName"] = "refreshnocache";
                CPH.ObsSendRaw("PressInputPropertiesButton", one.ToString(Formatting.None), ObsConnection);
                n++;
            }
            CPH.SendMessage(n > 0 ? "Оновлено джерел: " + n : "Джерел ялинки й гірлянди в OBS не знайшлося", true);
        }
        catch (Exception ex)
        {
            CPH.LogWarn("[Ялинка] Не вдалося оновити джерела: " + ex.Message);
        }
        return true;
    }

    // ---------- шарик з аватаркою ----------
    private JObject Face(string nick, string login, string avatar)
    {
        JObject o = New("face", nick, "");
        o["id"] = login;
        o["a"] = avatar;
        o["c"] = Arg("color");
        return o;
    }

    // Адреса аватарки з Twitch. Якщо не вийшло, на шарику буде перша літера ніка.
    private string Avatar(string userId, string login)
    {
        try
        {
            var info = userId.Length > 0 ? CPH.TwitchGetExtendedUserInfoById(userId) : CPH.TwitchGetExtendedUserInfoByLogin(login);
            if (info != null && info.ProfileImageUrl != null) return info.ProfileImageUrl;
        }
        catch (Exception ex)
        {
            CPH.LogWarn("[Ялинка] Не вдалося взяти аватарку: " + ex.Message);
        }
        return "";
    }

    // Закрити нагороду в черзі Twitch або повернути бали. Працює, якщо нагороду створено через Streamer.bot.
    private void Close(bool done)
    {
        try
        {
            if (done) CPH.TwitchRedemptionFulfill(Arg("rewardId"), Arg("redemptionId"));
            else CPH.TwitchRedemptionCancel(Arg("rewardId"), Arg("redemptionId"));
        }
        catch (Exception ex)
        {
            CPH.LogWarn("[Ялинка] Не вдалося закрити нагороду: " + ex.Message);
        }
    }

    // ---------- відправлення в OBS ----------
    private bool Send(JObject data)
    {
        try
        {
            if (!CPH.ObsIsConnected(ObsConnection)) return true;
            JObject inner = new JObject();
            inner["event_name"] = "alona-tree";
            inner["event_data"] = data;
            JObject req = new JObject();
            req["vendorName"] = "obs-browser";
            req["requestType"] = "emit_event";
            req["requestData"] = inner;
            CPH.ObsSendRaw("CallVendorRequest", req.ToString(Formatting.None), ObsConnection);
        }
        catch (Exception ex)
        {
            CPH.LogWarn("[Ялинка] Не вдалося передати подію в OBS: " + ex.Message);
        }
        return true;
    }

    private static JObject New(string kind)
    {
        JObject o = new JObject();
        o["k"] = kind;
        return o;
    }

    private static JObject New(string kind, string nick, string value)
    {
        JObject o = New(kind);
        o["n"] = nick;
        o["v"] = value;
        return o;
    }

    // ---------- дрібниці ----------
    private string Giver(string nick)
    {
        return Flag("anonymous") || nick.Length == 0 ? "Анонім" : nick;
    }

    private static string Name(string[] w, int from, string fallback)
    {
        if (w.Length <= from) return fallback;
        string n = string.Join(" ", w, from, w.Length - from).TrimStart('@').Trim();
        if (n.Length > 25) n = n.Substring(0, 25);
        return n.Length > 0 ? n : fallback;
    }

    private static string Num(string s, string fallback)
    {
        double d;
        return double.TryParse(s, out d) ? s : fallback;
    }

    private string Arg(string key)
    {
        object v;
        if (!args.TryGetValue(key, out v) || v == null) return "";
        return v.ToString().Trim();
    }

    private bool Flag(string key)
    {
        return Arg(key).ToLowerInvariant() == "true";
    }
}
