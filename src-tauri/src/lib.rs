// Quickpoeter 2 — бэкенд на Tauri 2.
// Ядро поиска рифм и словарь ударений: quickpoeter_core (sitandr), GPL-3.0.

use once_cell::sync::Lazy;
use quickpoeter::api::{find, find_from_args, string2word, Args};
use quickpoeter::finder::WordCollector;
use quickpoeter::meaner::MeanTheme;
use quickpoeter::rhyme_index::{exact_key, Level, RhymeIndex};
use quickpoeter::reader::{GeneralSettings, MeanStrThemes};
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::Manager;

// Словари встроены в бинарник (WordCollector::default), отдельная папка ресурсов не нужна.
static WC: Lazy<WordCollector> = Lazy::new(WordCollector::default);
static MF: Lazy<MeanStrThemes> = Lazy::new(MeanStrThemes::default);
static GS: Lazy<GeneralSettings> = Lazy::new(GeneralSettings::default);

const VOWELS: &str = "аеёиоуыэюя";

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

// ---------- Словарь и рифмы ----------

#[tauri::command(async)]
fn load_data() {
    Lazy::force(&WC);
    // Индекс точных рифм строится ~1–2 с — в фоне, чтобы первое окно открылось сразу
    std::thread::spawn(|| { Lazy::force(&RI); });
}

static RI: Lazy<RhymeIndex> = Lazy::new(|| RhymeIndex::build(&WC));

#[derive(Serialize)]
struct LeveledRhyme {
    word: String,
    stress: usize,
    syllables: usize,
    level: &'static str,
}

/// Рифмы по совпадению окончания (точные, затем приблизительные), от частых слов к редким.
#[tauri::command(async)]
fn exact_rhymes(word: String, stress: Option<usize>, limit: usize) -> Vec<LeveledRhyme> {
    let w = word.to_lowercase().replace(['\u{301}', '\''], "");
    let Some(st) = stress.or_else(|| stress_variants(&w).first().copied()) else { return vec![] };
    let key = exact_key(&w, st);
    if key.is_empty() { return vec![]; }
    let words = WC.all_words();
    RI.lookup(&key, limit + 1)
        .into_iter()
        .map(|(i, l)| (&words[i as usize], l))
        .filter(|(x, _)| x.src != w)
        .take(limit)
        .map(|(x, l)| LeveledRhyme {
            word: x.src.clone(),
            stress: x.get_stresses().0,
            syllables: vowel_count(&x.src),
            level: if l == Level::Exact { "exact" } else { "approx" },
        })
        .collect()
}

fn vowel_count(s: &str) -> usize {
    s.chars().filter(|c| VOWELS.contains(*c)).count()
}

/// Варианты ударения (индексы гласных) для слова, с запасными стратегиями для слов не из словаря.
fn stress_variants(w: &str) -> Vec<usize> {
    let v = WC.get_stress_variants(w);
    if !v.is_empty() {
        return v;
    }
    let chars: Vec<char> = w.chars().collect();
    // 1) «е» вместо «ё»: «мимолетное» → «мимолётное», «еще» → «ещё»
    for (i, c) in chars.iter().enumerate() {
        if *c == 'е' {
            let mut alt = chars.clone();
            alt[i] = 'ё';
            let alt: String = alt.into_iter().collect();
            let v = WC.get_stress_variants(&alt);
            if !v.is_empty() {
                return v;
            }
        }
    }
    // 2) Поэтические формы на «-ье/-ья/-ью…»: «мгновенье» → «мгновение»
    for i in (1..chars.len().saturating_sub(1)).rev() {
        if chars[i] == 'ь' && VOWELS.contains(chars[i + 1]) {
            let k = vowel_count(&chars[..i].iter().collect::<String>());
            let mut alt = chars.clone();
            alt[i] = 'и';
            let alt: String = alt.into_iter().collect();
            let v: Vec<usize> = WC
                .get_stress_variants(&alt)
                .into_iter()
                .filter_map(|st| if st < k { Some(st) } else if st > k { Some(st - 1) } else { None })
                .collect();
            if !v.is_empty() {
                return v;
            }
            break;
        }
    }
    vec![]
}

/// Для каждого слова — список вариантов ударения (первый — основной) или пустой список.
#[tauri::command(async)]
fn find_stresses(words: Vec<String>) -> Vec<Vec<usize>> {
    words.into_iter().map(|w| stress_variants(&w.to_lowercase())).collect()
}

#[derive(Serialize)]
struct Rhyme {
    word: String,
    stress: usize,
    syllables: usize,
}

fn select_words_from_text(text: &[String]) -> Vec<String> {
    text.iter()
        .flat_map(|s| {
            s.to_lowercase()
                .chars()
                .map(|c| match c {
                    'а'..='я' | 'ё' | ' ' => c,
                    _ => ' ',
                })
                .collect::<String>()
                .split(' ')
                .filter(|s| !s.is_empty())
                .map(|s| s.to_string())
                .collect::<Vec<_>>()
        })
        .collect()
}

/// mean: None — без смысла, "Auto" — по словам текста, иначе ключ темы из themes.yaml.
#[tauri::command(async)]
fn get_rhymes(word: String, top_n: u32, mean: Option<String>, text: Vec<String>) -> Result<Vec<Rhyme>, String> {
    let gs: &GeneralSettings = &GS;
    let found = if mean.as_deref() == Some("Auto") {
        let theme = MeanTheme::from_strings_filter(&WC, &select_words_from_text(&text));
        find(&WC, gs, string2word(&WC, &word)?, theme.as_ref(), &Vec::<String>::new(), top_n)?
    } else {
        find_from_args(
            &WC,
            &MF,
            gs,
            &Args { to_find: word, theme: mean, rps: None, top_n, debug: false, measure: None },
        )?
    };
    Ok(found
        .into_iter()
        .map(|r| Rhyme {
            word: r.word.src.clone(),
            stress: r.word.get_stresses().0,
            syllables: r.word.src.chars().filter(|c| VOWELS.contains(*c)).count(),
        })
        .collect())
}

#[tauri::command]
fn get_themes() -> Vec<String> {
    let mut v: Vec<String> = MF.str_themes.keys().cloned().collect();
    v.sort();
    v
}

// ---------- Пути ----------

fn app_data(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let p = app.path().app_data_dir().map_err(err)?;
    fs::create_dir_all(&p).map_err(err)?;
    Ok(p)
}

#[tauri::command]
fn default_library_dir(app: tauri::AppHandle) -> Result<String, String> {
    let mut p = app.path().document_dir().map_err(err)?;
    p.push("Quickpoeter");
    fs::create_dir_all(&p).map_err(err)?;
    Ok(p.to_string_lossy().to_string())
}

// ---------- Библиотека ----------

#[derive(Serialize)]
struct PoemMeta {
    title: String,
    path: String,
    ext: String,
    modified: u64,
}

fn is_poem(p: &Path) -> bool {
    matches!(p.extension().and_then(|e| e.to_str()).map(|e| e.to_lowercase()).as_deref(), Some("md") | Some("txt"))
}

#[tauri::command]
fn list_poems(dir: String) -> Result<Vec<PoemMeta>, String> {
    let dir = PathBuf::from(dir);
    fs::create_dir_all(&dir).map_err(err)?;
    let mut out = vec![];
    for entry in fs::read_dir(&dir).map_err(err)? {
        let p = entry.map_err(err)?.path();
        if !p.is_file() || !is_poem(&p) {
            continue;
        }
        let modified = fs::metadata(&p)
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_secs())
            .unwrap_or(0);
        out.push(PoemMeta {
            title: p.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default(),
            ext: p.extension().map(|s| s.to_string_lossy().to_lowercase()).unwrap_or_default(),
            path: p.to_string_lossy().to_string(),
            modified,
        });
    }
    out.sort_by(|a, b| b.modified.cmp(&a.modified));
    Ok(out)
}

#[tauri::command]
fn read_text(path: String) -> Result<String, String> {
    fs::read_to_string(path).map_err(err)
}

#[tauri::command]
fn write_text(path: String, text: String) -> Result<(), String> {
    if let Some(parent) = Path::new(&path).parent() {
        fs::create_dir_all(parent).map_err(err)?;
    }
    fs::write(path, text).map_err(err)
}

#[tauri::command]
fn write_bytes(path: String, bytes: Vec<u8>) -> Result<(), String> {
    fs::write(path, bytes).map_err(err)
}

fn clean_name(name: &str) -> String {
    let s: String = name
        .chars()
        .map(|c| if "\\/:*?\"<>|".contains(c) || c.is_control() { ' ' } else { c })
        .collect();
    let s = s.trim().trim_end_matches('.').to_string();
    if s.is_empty() { "Без названия".to_string() } else { s }
}

/// Создаёт новый файл с уникальным именем и возвращает путь.
#[tauri::command]
fn create_poem(dir: String, title: String, ext: String, text: String) -> Result<String, String> {
    let ext = if ext == "txt" { "txt" } else { "md" };
    let base = clean_name(&title);
    let dir = PathBuf::from(dir);
    fs::create_dir_all(&dir).map_err(err)?;
    let mut n = 1;
    loop {
        let name = if n == 1 { format!("{}.{}", base, ext) } else { format!("{} {}.{}", base, n, ext) };
        let p = dir.join(name);
        if !p.exists() {
            fs::write(&p, text).map_err(err)?;
            return Ok(p.to_string_lossy().to_string());
        }
        n += 1;
    }
}

/// Переименовывает файл в той же папке, расширение сохраняется. Возвращает новый путь.
#[tauri::command]
fn rename_poem(path: String, title: String) -> Result<String, String> {
    let p = PathBuf::from(&path);
    let ext = p.extension().map(|e| e.to_string_lossy().to_string()).unwrap_or_else(|| "md".into());
    let np = p.with_file_name(format!("{}.{}", clean_name(&title), ext));
    if np == p {
        return Ok(path);
    }
    if np.exists() {
        return Err("Файл с таким именем уже есть".into());
    }
    fs::rename(&p, &np).map_err(err)?;
    Ok(np.to_string_lossy().to_string())
}

// ---------- История версий ----------

fn history_dir(app: &tauri::AppHandle, path: &str) -> Result<PathBuf, String> {
    // Папка истории по хешу пути файла
    let mut h: u64 = 1469598103934665603;
    for b in path.to_lowercase().bytes() {
        h ^= b as u64;
        h = h.wrapping_mul(1099511628211);
    }
    let d = app_data(app)?.join("history").join(format!("{:016x}", h));
    fs::create_dir_all(&d).map_err(err)?;
    Ok(d)
}

#[derive(Serialize)]
struct Snapshot {
    path: String,
    time: u64,
    lines: usize,
    preview: String,
}

#[tauri::command]
fn add_snapshot(app: tauri::AppHandle, path: String, text: String) -> Result<(), String> {
    let d = history_dir(&app, &path)?;
    // Не дублируем одинаковые снимки подряд
    let mut existing: Vec<PathBuf> = fs::read_dir(&d).map_err(err)?.filter_map(|e| e.ok().map(|e| e.path())).collect();
    existing.sort();
    if let Some(last) = existing.last() {
        if fs::read_to_string(last).map(|t| t == text).unwrap_or(false) {
            return Ok(());
        }
    }
    let ms = SystemTime::now().duration_since(UNIX_EPOCH).map_err(err)?.as_millis();
    fs::write(d.join(format!("{:015}.txt", ms)), &text).map_err(err)?;
    // Храним последние 200 снимков
    if existing.len() >= 200 {
        for old in &existing[..existing.len() - 199] {
            let _ = fs::remove_file(old);
        }
    }
    Ok(())
}

#[tauri::command]
fn list_snapshots(app: tauri::AppHandle, path: String) -> Result<Vec<Snapshot>, String> {
    let d = history_dir(&app, &path)?;
    let mut out = vec![];
    for e in fs::read_dir(&d).map_err(err)? {
        let p = e.map_err(err)?.path();
        let time = p.file_stem().and_then(|s| s.to_str()).and_then(|s| s.parse::<u64>().ok()).unwrap_or(0);
        let text = fs::read_to_string(&p).unwrap_or_default();
        let lines = text.lines().filter(|l| !l.trim().is_empty()).count();
        let preview = text.lines().find(|l| !l.trim().is_empty()).unwrap_or("").chars().take(60).collect();
        out.push(Snapshot { path: p.to_string_lossy().to_string(), time, lines, preview });
    }
    out.sort_by(|a, b| b.time.cmp(&a.time));
    Ok(out)
}

// ---------- Настройки ----------

#[tauri::command]
fn load_settings(app: tauri::AppHandle) -> Result<String, String> {
    let p = app_data(&app)?.join("settings.json");
    Ok(fs::read_to_string(p).unwrap_or_else(|_| "{}".into()))
}

#[tauri::command]
fn save_settings(app: tauri::AppHandle, json: String) -> Result<(), String> {
    let p = app_data(&app)?.join("settings.json");
    fs::write(p, json).map_err(err)
}

// ---------- Классика (общественное достояние, встроена в программу) ----------

#[derive(Serialize)]
struct Classic {
    id: String,
    title: String,
    author: String,
    text: String,
}

#[tauri::command]
fn list_classics() -> Vec<Classic> {
    let raw: [(&str, &str); 7] = [
        ("pushkin-k", include_str!("../classics/pushkin-k.md")),
        ("pushkin-zimnee-utro", include_str!("../classics/pushkin-zimnee-utro.md")),
        ("pushkin-zimniy-vecher", include_str!("../classics/pushkin-zimniy-vecher.md")),
        ("lermontov-parus", include_str!("../classics/lermontov-parus.md")),
        ("lermontov-tuchi", include_str!("../classics/lermontov-tuchi.md")),
        ("tyutchev-groza", include_str!("../classics/tyutchev-groza.md")),
        ("fet-shepot", include_str!("../classics/fet-shepot.md")),
    ];
    raw.iter()
        .map(|(id, src)| {
            // Формат: первая строка «# Название», вторая «Автор», затем пустая строка и текст
            let mut lines = src.lines();
            let title = lines.next().unwrap_or("").trim_start_matches('#').trim().to_string();
            let author = lines.next().unwrap_or("").trim().to_string();
            let text = lines.collect::<Vec<_>>().join("\n").trim().to_string();
            Classic { id: id.to_string(), title, author, text }
        })
        .collect()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|_app| {
            // Словарь грузится в фоне, чтобы окно открылось сразу
            std::thread::spawn(|| {
                Lazy::force(&WC);
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_data,
            find_stresses,
            get_rhymes,
            exact_rhymes,
            get_themes,
            default_library_dir,
            list_poems,
            read_text,
            write_text,
            write_bytes,
            create_poem,
            rename_poem,
            add_snapshot,
            list_snapshots,
            load_settings,
            save_settings,
            list_classics
        ])
        .run(tauri::generate_context!())
        .expect("Не удалось запустить Quickpoeter");
}
