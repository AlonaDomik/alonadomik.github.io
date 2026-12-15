// DomikPAD: керування OBS з телефона.
//
// Куди вставляти: у Streamer.bot створи екшен з назвою  DomikPAD: OBS  (рівно така назва),
// додай підекшен  Core → C# → Execute C# Code,  встав увесь цей код, натисни «Save and Compile».
// Додаткових тригерів не потрібно: екшен запускає лише DomikPAD через WebSocket.
//
// Що вміє (аргумент command):
//   status        — просто оновити стан для пульта (сцени, ефір, запис, звук)
//   scene         — перемкнути сцену (name = назва сцени; дозволені лише сцени, що реально є в OBS)
//   stream_toggle — почати / зупинити ефір
//   record_toggle — почати / зупинити запис
//   mute_toggle   — вимкнути / увімкнути звук джерела (name; лише з переліку audio від пульта)
// Будь-яка інша команда ігнорується.
//
// Стан після кожної дії пишеться в тимчасову глобальну змінну  pad_obs  (JSON), її читає пульт.

using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

public class CPHInline
{
    private const string StateVar = "pad_obs";

    public bool Execute()
    {
        string cmd = Arg("command", "status").Trim().ToLowerInvariant();
        string name = Arg("name", "").Trim();
        var audio = Arg("audio", "")
            .Split(new[] { ',', ';' }, StringSplitOptions.RemoveEmptyEntries)
            .Select(s => s.Trim())
            .Where(s => s.Length > 0)
            .Distinct()
            .ToList();

        bool connected = true;
        var scenes = new List<string>();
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

    // Перелік стану, який бачить пульт.
    private void Publish(bool connected, List<string> scenes, string current, List<string> audio)
    {
        var o = new JObject();
        o["t"] = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        o["obs"] = connected;
        o["scene"] = current;
        o["scenes"] = new JArray(scenes);

        bool live = false, rec = false;
        var mutes = new JObject();
        if (connected)
        {
            try { live = CPH.ObsIsStreaming(); } catch (Exception) { }
            try { rec = RecordActive(); } catch (Exception) { }
            foreach (string a in audio)
            {
                try { mutes[a] = (bool)Obs("GetInputMute", Obj("inputName", a))["inputMuted"]; }
                catch (Exception) { /* такого джерела в OBS немає: пульт покаже його як невідоме */ }
            }
        }
        o["live"] = live;
        o["rec"] = rec;
        o["audio"] = mutes;

        CPH.SetGlobalVar(StateVar, o.ToString(Formatting.None), false);
    }

    private bool RecordActive()
    {
        JToken v = Obs("GetRecordStatus")["outputActive"];
        return v != null && (bool)v;
    }

    private JObject Obs(string request, JObject data = null)
    {
        string json = CPH.ObsSendRaw(request, data == null ? "{}" : data.ToString(Formatting.None), 0);
        return string.IsNullOrWhiteSpace(json) ? new JObject() : JObject.Parse(json);
    }

    private static JObject Obj(string key, string value)
    {
        var o = new JObject();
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
