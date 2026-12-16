// DomikPAD: показники ПК для пульта (процесор, пам'ять, відеокарта).
//
// Куди вставляти: у Streamer.bot створи ОКРЕМИЙ екшен з назвою  DomikPAD: ПК  (рівно така назва),
// додай підекшен  Core → C# → Execute C# Code,  встав увесь цей код, натисни «Save and Compile».
// Тригери не потрібні: екшен запускає лише DomikPAD, і лише поки на телефоні відкрита сторінка «ПК».
//
// ВАЖЛИВО: потрібне посилання на System.dll. У вікні C# відкрий внизу вкладку References, натисни правою кнопкою
// у білому полі → Add reference from file... → вкажи файл
//     C:\Windows\Microsoft.NET\Framework64\v4.0.30319\System.dll
// (якщо його там немає, спробуй C:\Windows\Microsoft.NET\Framework\v4.0.30319\System.dll), потім Save and Compile.
// Без цього компілятор не знає лічильників продуктивності (PerformanceCounter).
//
// Звідки дані (так само, як у Диспетчері задач Windows, без стороніх програм і драйверів):
//   процесор    — лічильник Windows «Processor Information»
//   пам'ять     — системний виклик GlobalMemoryStatusEx
//   відеокарта  — лічильники Windows «GPU Engine» (працює для AMD, NVIDIA, Intel)
//   температура відеокарти — запит до драйвера через gdi32; якщо драйвер її не віддає, на пульті буде «—».
//                Якщо з температурою щось не так, зміни нижче true на false.
//
// Результат пишеться в тимчасову глобальну змінну  pad_pc  (JSON), її читає пульт.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

public class CPHInline
{
    private const string StateVar = "pad_pc";
    private const bool TryGpuTemperature = true;

    public bool Execute()
    {
        JObject o = new JObject();
        o["t"] = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        o["ms"] = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        o["cpu"] = JValue.CreateNull();
        o["ram"] = JValue.CreateNull();
        o["gpu"] = JValue.CreateNull();
        o["gpuT"] = JValue.CreateNull();

        // Перший зріз лічильників; другий беремо через коротку паузу, щоб порахувати завантаження.
        PerformanceCounter cpuCounter = OpenCpuCounter();
        InstanceDataCollection gpuFirst = ReadGpu();

        ReadRam(o);

        if (TryGpuTemperature)
        {
            double temp = GpuTemperature();
            if (temp > 0) o["gpuT"] = Math.Round(temp, 0);
        }

        System.Threading.Thread.Sleep(400);

        if (cpuCounter != null)
        {
            try
            {
                double c = cpuCounter.NextValue();
                o["cpu"] = Math.Round(Clamp(c), 1);
            }
            catch (Exception) { }
            try { cpuCounter.Dispose(); }
            catch (Exception) { }
        }

        double gpuLoad = GpuLoad(gpuFirst);
        if (gpuLoad >= 0) o["gpu"] = Math.Round(Clamp(gpuLoad), 1);

        CPH.SetGlobalVar(StateVar, o.ToString(Formatting.None), false);
        return true;
    }

    private static double Clamp(double v)
    {
        if (v < 0) return 0;
        if (v > 100) return 100;
        return v;
    }

    // ---------- Процесор ----------

    private static PerformanceCounter OpenCpuCounter()
    {
        string[][] variants = new string[][]
        {
            new string[] { "Processor Information", "% Processor Utility", "_Total" },
            new string[] { "Processor", "% Processor Time", "_Total" }
        };
        foreach (string[] v in variants)
        {
            try
            {
                PerformanceCounter pc = new PerformanceCounter(v[0], v[1], v[2]);
                pc.NextValue();
                return pc;
            }
            catch (Exception) { }
        }
        return null;
    }

    // ---------- Відеокарта: навантаження ----------

    private static InstanceDataCollection ReadGpu()
    {
        try
        {
            PerformanceCounterCategory cat = new PerformanceCounterCategory("GPU Engine");
            InstanceDataCollectionCollection all = cat.ReadCategory();
            return all["Utilization Percentage"];
        }
        catch (Exception) { return null; }
    }

    // Як у Диспетчері задач: навантаження кожного «двигуна» відеокарти — сума по всіх програмах,
    // а загальне значення — найбільше з них.
    private static double GpuLoad(InstanceDataCollection first)
    {
        if (first == null) return -1;
        try
        {
            InstanceDataCollection second = ReadGpu();
            if (second == null) return -1;

            Dictionary<string, double> engines = new Dictionary<string, double>();
            foreach (string inst in second.Keys)
            {
                if (!first.Contains(inst)) continue;
                float v = CounterSample.Calculate(first[inst].Sample, second[inst].Sample);
                int p = inst.IndexOf("_luid_", StringComparison.Ordinal);
                string key = p >= 0 ? inst.Substring(p) : inst;
                double sum;
                engines.TryGetValue(key, out sum);
                engines[key] = sum + v;
            }

            double best = -1;
            foreach (double load in engines.Values)
            {
                if (load > best) best = load;
            }
            return best;
        }
        catch (Exception) { return -1; }
    }

    // ---------- Пам'ять ----------

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
    private class MEMORYSTATUSEX
    {
        public uint dwLength;
        public uint dwMemoryLoad;
        public ulong ullTotalPhys;
        public ulong ullAvailPhys;
        public ulong ullTotalPageFile;
        public ulong ullAvailPageFile;
        public ulong ullTotalVirtual;
        public ulong ullAvailVirtual;
        public ulong ullAvailExtendedVirtual;

        public MEMORYSTATUSEX()
        {
            dwLength = (uint)Marshal.SizeOf(typeof(MEMORYSTATUSEX));
        }
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool GlobalMemoryStatusEx([In, Out] MEMORYSTATUSEX lpBuffer);

    private static void ReadRam(JObject o)
    {
        try
        {
            MEMORYSTATUSEX m = new MEMORYSTATUSEX();
            if (GlobalMemoryStatusEx(m) && m.ullTotalPhys > 0)
            {
                double total = m.ullTotalPhys;
                double used = total - m.ullAvailPhys;
                o["ram"] = Math.Round(used / total * 100.0, 1);
                o["ramUsed"] = Math.Round(used / 1073741824.0, 1);
                o["ramTotal"] = Math.Round(total / 1073741824.0, 1);
            }
        }
        catch (Exception) { }
    }

    // ---------- Відеокарта: температура (найкращі зусилля) ----------

    [StructLayout(LayoutKind.Sequential)]
    private struct LUID
    {
        public uint LowPart;
        public int HighPart;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct D3DKMT_ADAPTERINFO
    {
        public uint hAdapter;
        public LUID AdapterLuid;
        public uint NumOfSources;
        public int bPresentMoveRegionsPreferred;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct D3DKMT_ENUMADAPTERS2
    {
        public uint NumAdapters;
        public IntPtr pAdapters;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct D3DKMT_QUERYADAPTERINFO
    {
        public uint hAdapter;
        public int Type;
        public IntPtr pPrivateDriverData;
        public uint PrivateDriverDataSize;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct D3DKMT_CLOSEADAPTER
    {
        public uint hAdapter;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct D3DKMT_ADAPTER_PERFDATA
    {
        public uint PhysicalAdapterIndex;
        public ulong MemoryFrequency;
        public ulong MaxMemoryFrequency;
        public ulong MaxMemoryFrequencyOC;
        public ulong MemoryBandwidth;
        public ulong PCIEBandwidth;
        public uint FanRPM;
        public uint Power;
        public uint Temperature; // у десятих долях градуса Цельсія
        public byte PowerStateOverride;
    }

    [DllImport("gdi32.dll")]
    private static extern int D3DKMTEnumAdapters2(ref D3DKMT_ENUMADAPTERS2 data);

    [DllImport("gdi32.dll")]
    private static extern int D3DKMTQueryAdapterInfo(ref D3DKMT_QUERYADAPTERINFO data);

    [DllImport("gdi32.dll")]
    private static extern int D3DKMTCloseAdapter(ref D3DKMT_CLOSEADAPTER data);

    private const int AdapterPerfDataType = 62; // KMTQAITYPE_ADAPTERPERFDATA

    private static double GpuTemperature()
    {
        double best = -1;
        try
        {
            D3DKMT_ENUMADAPTERS2 en = new D3DKMT_ENUMADAPTERS2();
            if (D3DKMTEnumAdapters2(ref en) != 0 || en.NumAdapters == 0) return -1;

            int count = (int)en.NumAdapters;
            int size = Marshal.SizeOf(typeof(D3DKMT_ADAPTERINFO));
            en.pAdapters = Marshal.AllocHGlobal(size * count);
            try
            {
                if (D3DKMTEnumAdapters2(ref en) != 0) return -1;
                count = (int)en.NumAdapters;
                for (int i = 0; i < count; i++)
                {
                    IntPtr item = new IntPtr(en.pAdapters.ToInt64() + (long)i * size);
                    D3DKMT_ADAPTERINFO info = (D3DKMT_ADAPTERINFO)Marshal.PtrToStructure(item, typeof(D3DKMT_ADAPTERINFO));
                    try
                    {
                        double t = AdapterTemperature(info.hAdapter);
                        if (t > best) best = t;
                    }
                    finally
                    {
                        D3DKMT_CLOSEADAPTER close = new D3DKMT_CLOSEADAPTER();
                        close.hAdapter = info.hAdapter;
                        D3DKMTCloseAdapter(ref close);
                    }
                }
            }
            finally
            {
                Marshal.FreeHGlobal(en.pAdapters);
            }
        }
        catch (Exception) { return -1; }
        return best;
    }

    private static double AdapterTemperature(uint adapter)
    {
        const int bufferSize = 1024; // з запасом: драйвер не може писати за межі нашого буфера
        IntPtr buf = Marshal.AllocHGlobal(bufferSize);
        try
        {
            for (int i = 0; i < bufferSize; i += 8) Marshal.WriteInt64(buf, i, 0);

            D3DKMT_QUERYADAPTERINFO q = new D3DKMT_QUERYADAPTERINFO();
            q.hAdapter = adapter;
            q.Type = AdapterPerfDataType;
            q.pPrivateDriverData = buf;
            q.PrivateDriverDataSize = (uint)Marshal.SizeOf(typeof(D3DKMT_ADAPTER_PERFDATA));
            if (D3DKMTQueryAdapterInfo(ref q) != 0) return -1;

            D3DKMT_ADAPTER_PERFDATA d = (D3DKMT_ADAPTER_PERFDATA)Marshal.PtrToStructure(buf, typeof(D3DKMT_ADAPTER_PERFDATA));
            double celsius = d.Temperature / 10.0;
            return (celsius >= 1 && celsius <= 150) ? celsius : -1;
        }
        finally
        {
            Marshal.FreeHGlobal(buf);
        }
    }
}
