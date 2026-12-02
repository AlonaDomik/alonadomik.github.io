Короткі налаштування для OBS і звуку
Розмір джерела Browser в OBS: Ширина 600, висота 250.

Як чути звук Error у навушниках і на стрімі: У властивостях Browser Source поставте галочку Керувати звуком через OBS (Control audio via OBS), а потім у мікшері звуку OBS → Розширені властивості аудіо виставте для цього джерела режим Моніторинг і вивід (Monitor and Output).

Якщо потрібен власний MP3: Киньте файл (наприклад, error.mp3) у папку поруч з index.html і впишіть його назву в рядок const CUSTOM_SOUND_FILE = 'error.mp3';. Якщо ж звук уже програється у вас окремо через Streamer.bot, просто додайте ?sound=0 до шляху файлу в OBS, щоб не було подвоєння.

Команди для Streamer.bot (на 10 хвилин):
// Старт редімки (10:00):
CPH.WebsocketBroadcastJson("{\"overlay\":\"bez_laiky\",\"action\":\"start\",\"seconds\":600}");

// Скидання при матюку (звук Error + анімація + скид на 10:00):
CPH.WebsocketBroadcastJson("{\"overlay\":\"bez_laiky\",\"action\":\"reset\"}");