// Побажання з вази: глядач купує нагороду, стрімерка дістає паперовий папірець і пише його номер, на екрані розгортається побажання.
//
// Куди вставляти: Streamer.bot → Actions → екшен «Побажання з вази» → Execute C# Code → Find Refs → Save and Compile.
//
// Тригери цього екшена:
//   Twitch → Channel Reward → Reward Redemption → «Побажання з вази 🎁»
//   Core → Commands → Command Triggered → !папірець
//
// Команда для модераторів:
//   !папірець 37           — побажання № 37 тому, хто перший у черзі (якщо черги нема — для всієї зграї)
//   !папірець              — випадкове побажання, коли нема як тягнути самій (без повторів)
//   !папірець 37 Нік       — побажання № 37 для цього глядача, навіть без нагороди
//   !папірець черга        — хто чекає
//   !папірець повернути    — повернути бали всім, хто чекає
//   !папірець джерело      — додати віджет у ту сцену OBS, яка зараз на екрані
//
// Тексти: https://alonadomik.github.io/widgets/vaza/pobazhannia.json, номер = номер на паперовому папірці, 81–100 з перчиком.

using System;
using System.Collections.Generic;
using System.Net;
using System.Text;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

public class CPHInline
{
    private const int ObsConnection = 0;
    private const string Page = "https://alonadomik.github.io/widgets/vaza/index.html";
    private const string List = "https://alonadomik.github.io/widgets/vaza/pobazhannia.json";
    private const string SourceName = "Ваза побажань";
    private const string QueueVar = "vaza_queue";
    private const string UsedVar = "vaza_used";
    // Стільки мілісекунд папірець розгортається на екрані; бот пише текст у чат уже після цього.
    private const int Reveal = 4300;

    private static readonly object Gate = new object();
    private static readonly Random Dice = new Random();
    private static List<string> wishes;

    public bool Execute()
    {
        string login = Arg("userName").ToLowerInvariant();
        string nick = Arg("user");
        if (nick.Length == 0) nick = login;

        if (CPH.GetEventType().ToString() == "TwitchRewardRedemption") return Redeem(nick, login);

        bool allowed = Flag("isModerator") || login == Arg("broadcastUserName").ToLowerInvariant();
        if (allowed && Arg("command").Length > 0) Command();
        return true;
    }

    // ---------- нагорода ----------
    private bool Redeem(string nick, string login)
    {
        int place;
        lock (Gate)
        {
            JArray queue = Load(QueueVar);
            JObject one = new JObject();
            one["nick"] = nick;
            one["login"] = login;
            one["reward"] = Arg("rewardId");
            one["redemption"] = Arg("redemptionId");
            queue.Add(one);
            Save(QueueVar, queue);
            place = queue.Count;
        }
        Say(place == 1
            ? "@" + nick + ", мама вже тягне для вас папірець 🎁"
            : "@" + nick + ", чую шурхіт у вазі! Ваш папірець буде " + place + "-м за чергою 🎁");
        return true;
    }

    // ---------- команда ----------
    private void Command()
    {
        string[] w = Arg("rawInput").Split(new char[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
        int s = w.Length > 0 && w[0].StartsWith("!") ? 1 : 0;
        string what = w.Length > s ? w[s].ToLowerInvariant() : "";

        if (what == "черга") { ShowQueue(); return; }
        if (what == "повернути") { Refund(); return; }
        if (what == "джерело") { AddSource(); return; }

        int num = 0;
        string target = "";
        if (what.Length > 0)
        {
            if (!int.TryParse(what.TrimStart('№', '#'), out num) || num < 1 || num > 100)
            {
                Say("Номер папірця — від 1 до 100, наприклад !папірець 37. Ще є: !папірець (випадковий) · 37 Нік · черга · повернути · джерело");
                return;
            }
            if (w.Length > s + 1) target = string.Join(" ", w, s + 1, w.Length - s - 1).TrimStart('@').Trim();
        }

        JObject who = null;
        lock (Gate)
        {
            JArray queue = Load(QueueVar);
            foreach (JToken t in queue)
            {
                if (target.Length == 0 || Same(t, "nick", target) || Same(t, "login", target)) { who = (JObject)t; break; }
            }
            if (who != null)
            {
                queue.Remove(who);
                Save(QueueVar, queue);
            }
            num = Mark(num);
        }

        string nick = who != null ? (string)who["nick"] : target;
        if (who != null) Close(who, true);

        JObject data = new JObject();
        data["nick"] = nick.Length > 0 ? nick : "зграї";
        data["num"] = num;
        string text = Wish(num);
        if (text.Length > 0) data["text"] = text;
        if (Show(data)) CPH.Wait(Reveal);
        if (text.Length > 0) Say((num > 80 ? "🌶 " : "🎁 ") + (nick.Length > 0 ? "@" + nick + ", ваш папірець № " : "Папірець для зграї, № ") + num + ": " + text);
    }

    // Запам'ятовує витягнутий номер. Нуль означає «вибери сам»: береться той, якого ще не було.
    private int Mark(int num)
    {
        JArray used = Load(UsedVar);
        List<int> free = new List<int>();
        for (int i = 1; i <= 100; i++)
        {
            bool was = false;
            foreach (JToken t in used) if ((int)t == i) was = true;
            if (!was) free.Add(i);
        }
        if (free.Count == 0)
        {
            used = new JArray();
            for (int i = 1; i <= 100; i++) free.Add(i);
        }
        if (num == 0) num = free[Dice.Next(free.Count)];
        if (free.Contains(num)) used.Add(num);
        Save(UsedVar, used);
        return num;
    }

    private void ShowQueue()
    {
        List<string> names = new List<string>();
        lock (Gate) foreach (JToken t in Load(QueueVar)) names.Add((string)t["nick"]);
        int more = names.Count - 10;
        if (more > 0) names = names.GetRange(0, 10);
        Say(names.Count == 0 ? "Черги до вази немає" : "Чекають на папірець: " + string.Join(", ", names) + (more > 0 ? " і ще " + more : ""));
    }

    private void Refund()
    {
        JArray queue;
        lock (Gate)
        {
            queue = Load(QueueVar);
            Save(QueueVar, new JArray());
        }
        foreach (JToken t in queue) Close((JObject)t, false);
        Say(queue.Count == 0 ? "Черги до вази немає" : "Бали повернуто, черга до вази порожня. Повернень: " + queue.Count);
    }

    // ---------- тексти ----------
    private string Wish(int num)
    {
        if (wishes == null || wishes.Count < 100)
        {
            try
            {
                ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
                using (WebClient web = new WebClient())
                {
                    web.Encoding = Encoding.UTF8;
                    List<string> all = new List<string>();
                    foreach (JToken t in JArray.Parse(web.DownloadString(List))) all.Add((string)t);
                    wishes = all;
                }
            }
            catch (Exception ex)
            {
                CPH.LogWarn("[Ваза] Не вдалося завантажити побажання: " + ex.Message);
            }
        }
        return wishes != null && num <= wishes.Count ? wishes[num - 1] : "";
    }

    // ---------- OBS ----------
    private bool Show(JObject data)
    {
        try
        {
            if (!CPH.ObsIsConnected(ObsConnection)) return false;
            JObject inner = new JObject();
            inner["event_name"] = "alona-vaza";
            inner["event_data"] = data;
            JObject req = new JObject();
            req["vendorName"] = "obs-browser";
            req["requestType"] = "emit_event";
            req["requestData"] = inner;
            Raw("CallVendorRequest", req);
            return true;
        }
        catch (Exception ex)
        {
            CPH.LogWarn("[Ваза] Не вдалося передати папірець в OBS: " + ex.Message);
            return false;
        }
    }

    private void AddSource()
    {
        try
        {
            if (!CPH.ObsIsConnected(ObsConnection))
            {
                Say("OBS зараз не на зв'язку зі Streamer.bot");
                return;
            }
            string scene = CPH.ObsGetCurrentScene(ObsConnection);

            JObject inScene = new JObject();
            inScene["sceneName"] = scene;
            if (Has(Raw("GetSceneItemList", inScene)["sceneItems"], "sourceName"))
            {
                Say("Ваза вже є в сцені «" + scene + "»");
                return;
            }

            JObject kind = new JObject();
            kind["inputKind"] = "browser_source";
            bool exists = Has(Raw("GetInputList", kind)["inputs"], "inputName");

            JObject add = new JObject();
            add["sceneName"] = scene;
            add["sceneItemEnabled"] = true;
            if (exists)
            {
                add["sourceName"] = SourceName;
                Raw("CreateSceneItem", add);
            }
            else
            {
                JObject settings = new JObject();
                settings["url"] = Page;
                settings["width"] = 1920;
                settings["height"] = 1080;
                settings["reroute_audio"] = true;
                settings["shutdown"] = false;
                settings["restart_when_active"] = false;
                add["inputName"] = SourceName;
                add["inputKind"] = "browser_source";
                add["inputSettings"] = settings;
                Raw("CreateInput", add);
            }
            bool done = Has(Raw("GetSceneItemList", inScene)["sceneItems"], "sourceName");
            Say(done ? "Вазу додано в сцену «" + scene + "» 🎁" : "Не вийшло додати вазу в сцену «" + scene + "», подробиці в журналі Streamer.bot");
        }
        catch (Exception ex)
        {
            CPH.LogWarn("[Ваза] Не вдалося додати джерело: " + ex.Message);
            Say("Не вийшло додати вазу в OBS, подробиці в журналі Streamer.bot");
        }
    }

    private static bool Has(JToken list, string field)
    {
        JArray items = list as JArray;
        if (items != null) foreach (JToken t in items) if ((string)t[field] == SourceName) return true;
        return false;
    }

    private JObject Raw(string request, JObject data)
    {
        string answer = CPH.ObsSendRaw(request, data.ToString(Formatting.None), ObsConnection);
        if (string.IsNullOrWhiteSpace(answer)) return new JObject();
        try { return JObject.Parse(answer); }
        catch (JsonException) { CPH.LogWarn("[Ваза] OBS на " + request + ": " + answer); return new JObject(); }
    }

    // ---------- Twitch ----------
    private void Close(JObject who, bool done)
    {
        string reward = (string)who["reward"] ?? "";
        string redemption = (string)who["redemption"] ?? "";
        if (reward.Length == 0 || redemption.Length == 0) return;
        try
        {
            if (done) CPH.TwitchRedemptionFulfill(reward, redemption);
            else CPH.TwitchRedemptionCancel(reward, redemption);
        }
        catch (Exception ex)
        {
            CPH.LogWarn("[Ваза] Не вдалося закрити нагороду: " + ex.Message);
        }
    }

    private void Say(string text)
    {
        CPH.SendMessage(text, true);
    }

    // ---------- дрібниці ----------
    private JArray Load(string name)
    {
        string raw = CPH.GetGlobalVar<string>(name, true);
        if (string.IsNullOrWhiteSpace(raw)) return new JArray();
        try { return JArray.Parse(raw); }
        catch (JsonException) { return new JArray(); }
    }

    private void Save(string name, JArray value)
    {
        CPH.SetGlobalVar(name, value.ToString(Formatting.None), true);
    }

    private static bool Same(JToken t, string field, string value)
    {
        return string.Equals((string)t[field], value, StringComparison.OrdinalIgnoreCase);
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
