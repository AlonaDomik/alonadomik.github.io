// DomikPAD: керування OBS з телефона (версія 2).
//
// Куди вставляти: у Streamer.bot відкрий екшен з назвою  DomikPAD: OBS  (рівно така назва),
// видали старий C#-підекшен, додай новий  Core → C# → Execute C# Code,  встав увесь цей код,
// натисни «Save and Compile». Додаткових тригерів не потрібно: екшен запускає лише DomikPAD.
//
// Що вміє (аргумент command):
//   status        — оновити стан для пульта (сцени, ефір, запис, звук, статистика)
//   scene         — перемкнути сцену (name; дозволені лише сцени, що реально є в OBS)
//   stream_toggle — почати / зупинити ефір
//   record_toggle — почати / зупинити запис
//   mute_toggle   — вимкнути / увімкнути звук джерела (name; лише з переліку audio від пульта)
//   volume        — гучність джерела (name, db від -100 до 10; лише з переліку audio від пульта)
// Будь-яка інша команда ігнорується.
//
// Стан після кожної дії пишеться в тимчасову глобальну змінну  pad_obs  (JSON), її читає пульт.

using System;
using System.Collections.Generic;
using System.Globalization;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

public class CPHInline
{
    private const string StateVar = "pad_obs";

    // Види джерел OBS, у яких може бути звук (їх пульт пропонує в налаштуваннях).
    private static readonly string[] AudioKindPrefixes = new string[]
    {
        "wasapi_", "browser_source", "ffmpeg_source", "vlc_source", "dshow_input"
    };

    public bool Execute()
    {
        string cmd = Arg("command", "status").Trim().ToLowerInvariant();
        string name = Arg("name", "").Trim();
        // Перелік звукових джерел від пульта: без пробілів і повторів (без System.Linq, його в Streamer.bot може не бути).
        List<string> audio = new List<string>();
        foreach (string part in Arg("audio", "").Split(new char[] { ',', ';' }, StringSplitOptions.RemoveEmptyEntries))
        {
            string t = part.Trim();
            if (t.Length > 0 && !audio.Contains(t)) audio.Add(t);
        }

        // Повзунок гучності: швидка гілка, без збирання всього стану.
        if (cmd == "volume")
        {
            SetVolume(name, audio);
            return true;
        }

        bool connected = true;
        List<string> scenes = new List<string>();
        string current = "";

        try
        {
            // Одним запитом: список сцен і поточна сцена.
            JObject list = Obs("GetSceneList");
            current = (string)list["currentProgramSceneName"] ?? "";
            JArray arr = list["scenes"] as JArray;
            if (arr != null)
            {
                foreach (JToken s in arr)
                {
                    string n = (string)s["sceneName"];
                    if (!string.IsNullOrEmpty(n)) scenes.Add(n);
                }
            }

            switch (cmd)
            {
                case "scene":
                    if (name.Length > 0 && scenes.Contains(name))
                    {
                        CPH.ObsSetScene(name);
                        current = name;
                    }
                    else CPH.LogWarn("[DomikPAD] Сцени «" + name + "» немає в OBS: перемикання пропущено.");
                    break;

                case "stream_toggle":
                    if (CPH.ObsIsStreaming()) CPH.ObsStopStreaming();
                    else CPH.ObsStartStreaming();
                    CPH.Wait(1000); // OBS потрібен момент, щоб змінити стан
                    break;

                case "record_toggle":
                    if (RecordActive()) CPH.ObsStopRecording();
                    else CPH.ObsStartRecording();
                    CPH.Wait(1000);
                    break;

                case "mute_toggle":
                    if (name.Length > 0 && audio.Contains(name))
                        Obs("ToggleInputMute", Obj("inputName", name));
                    else CPH.LogWarn("[DomikPAD] Джерело «" + name + "» не в переліку пульта: пропущено.");
                    break;

                case "status":
                    break;

                default:
                    CPH.LogWarn("[DomikPAD] Невідома команда: " + cmd);
                    break;
            }
        }
        catch (Exception ex)
        {
            connected = false;
            CPH.LogWarn("[DomikPAD] OBS не відповів: " + ex.Message);
        }

        Publish(connected, scenes, current, audio);
        return true;
    }

    private void SetVolume(string name, List<string> audio)
    {
        try
        {
            double db;
            string raw = Arg("db", "0").Trim().Replace(',', '.');
            if (name.Length > 0 && audio.Contains(name) &&
                double.TryParse(raw, NumberStyles.Float, CultureInfo.InvariantCulture, out db))
            {
                if (db < -100) db = -100;
                if (db > 10) db = 10;
                JObject data = new JObject();
                data["inputName"] = name;
                data["inputVolumeDb"] = db;
                Obs("SetInputVolume", data);
            }
            else CPH.LogWarn("[DomikPAD] Гучність: джерело «" + name + "» не в переліку або значення не число.");
        }
        catch (Exception ex)
        {
            CPH.LogWarn("[DomikPAD] Не вдалося змінити гучність: " + ex.Message);
        }
    }

    // Стан, який бачить пульт.
    private void Publish(bool connected, List<string> scenes, string current, List<string> audio)
    {
        JObject o = new JObject();
        long ms = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        o["t"] = ms / 1000;
        o["ms"] = ms;
        o["obs"] = connected;
        o["scene"] = current;
        o["scenes"] = new JArray(scenes);

        bool live = false, rec = false;
        JObject mutes = new JObject();
        JArray inputs = new JArray();

        if (connected)
        {
            try
            {
                JObject ss = Obs("GetStreamStatus");
                live = Bool(ss["outputActive"]);
                o["reconnecting"] = Bool(ss["outputReconnecting"]);
                o["liveMs"] = Num(ss["outputDuration"]);
                o["liveBytes"] = Num(ss["outputBytes"]);
                o["liveSkipped"] = Num(ss["outputSkippedFrames"]);
                o["liveTotal"] = Num(ss["outputTotalFrames"]);
                o["congestion"] = Math.Round(Num(ss["outputCongestion"]), 3);
            }
            catch (Exception) { }

            try
            {
                JObject rs = Obs("GetRecordStatus");
                rec = Bool(rs["outputActive"]);
                o["recMs"] = Num(rs["outputDuration"]);
            }
            catch (Exception) { }

            try
            {
                JObject st = Obs("GetStats");
                o["fps"] = Math.Round(Num(st["activeFps"]), 1);
                o["cpu"] = Math.Round(Num(st["cpuUsage"]), 1);
                o["renderMs"] = Math.Round(Num(st["averageFrameRenderTime"]), 1);
            }
            catch (Exception) { }

            try
            {
                JObject il = Obs("GetInputList");
                JArray ia = il["inputs"] as JArray;
                if (ia != null)
                {
                    foreach (JToken i in ia)
                    {
                        string n = (string)i["inputName"];
                        string k = (string)i["inputKind"] ?? "";
                        if (!string.IsNullOrEmpty(n) && IsAudioKind(k)) inputs.Add(n);
                    }
                }
            }
            catch (Exception) { }

            foreach (string a in audio)
            {
                try
                {
                    JToken muted = Obs("GetInputMute", Obj("inputName", a))["inputMuted"];
                    if (muted == null) continue; // такого джерела в OBS немає: пульт покаже його як невідоме
                    JObject item = new JObject();
                    item["muted"] = Bool(muted);
                    try
                    {
                        JToken db = Obs("GetInputVolume", Obj("inputName", a))["inputVolumeDb"];
                        if (db != null) item["db"] = Math.Round(Num(db), 1);
                    }
                    catch (Exception) { }
                    mutes[a] = item;
                }
                catch (Exception) { }
            }
        }

        o["live"] = live;
        o["rec"] = rec;
        o["inputs"] = inputs;
        o["audio"] = mutes;

        CPH.SetGlobalVar(StateVar, o.ToString(Formatting.None), false);
    }

    private static bool IsAudioKind(string kind)
    {
        foreach (string p in AudioKindPrefixes)
        {
            if (kind.StartsWith(p, StringComparison.OrdinalIgnoreCase)) return true;
        }
        return false;
    }

    private bool RecordActive()
    {
        JToken v = Obs("GetRecordStatus")["outputActive"];
        return Bool(v);
    }

    private static bool Bool(JToken t)
    {
        try { return t != null && (bool)t; }
        catch (Exception) { return false; }
    }

    private static double Num(JToken t)
    {
        try { return t == null ? 0 : (double)t; }
        catch (Exception) { return 0; }
    }

    private JObject Obs(string request, JObject data = null)
    {
        string json = CPH.ObsSendRaw(request, data == null ? "{}" : data.ToString(Formatting.None), 0);
        return string.IsNullOrWhiteSpace(json) ? new JObject() : JObject.Parse(json);
    }

    private static JObject Obj(string key, string value)
    {
        JObject o = new JObject();
        o[key] = value;
        return o;
    }

    private string Arg(string key, string fallback)
    {
        object v;
        if (args.TryGetValue(key, out v) && v != null) return Convert.ToString(v);
        return fallback;
    }
}
