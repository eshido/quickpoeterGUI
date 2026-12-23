//! Индекс рифм по нормализованному окончанию (Quickpoeter 2).
//! Нормализация повторяет `rhymeTail` из src/lib/analysis.ts: от ударной гласной до конца слова,
//! редукция заударных гласных, оглушение конечной согласной, без мягкого и твёрдого знаков.
use crate::finder::WordCollector;
use std::collections::HashMap;

const VOWELS: &str = "аеёиоуыэюя";
const IOT: &str = "еёюя";
const SOFTENS: &str = "еёюяи";
const NO_SOFT: &str = "жшцчщй";
const VOICELESS: &str = "пфктшсхцчщ";

fn is_vowel(c: char) -> bool {
    VOWELS.contains(c)
}
fn vowel_map(c: char) -> char {
    match c { 'я' => 'а', 'ю' => 'у', 'е' => 'э', 'ё' => 'о', 'ы' => 'и', _ => c }
}
fn reduce(c: char) -> char {
    match c { 'о' => 'а', 'э' => 'и', _ => c }
}
fn devoice(c: char) -> char {
    match c { 'б' => 'п', 'в' => 'ф', 'г' => 'к', 'д' => 'т', 'ж' => 'ш', 'з' => 'с', _ => c }
}
fn letters(s: &str) -> Vec<char> {
    s.to_lowercase().chars().filter(|c| ('а'..='я').contains(c) || *c == 'ё').collect()
}
fn soften_last(toks: &mut Vec<String>) {
    if let Some(t) = toks.last_mut() {
        let mut it = t.chars();
        if let (Some(c), None) = (it.next(), it.next()) {
            if !is_vowel(c) && !NO_SOFT.contains(c) { t.push('\''); }
        }
    }
}

/// Ключ рифмы: `before` — буквы до ударной гласной, `raw` — от неё до конца.
/// Копия `rhymeKey` из src/lib/analysis.ts — при правке меняйте оба места.
pub fn rhyme_key(before: &str, raw: &str) -> String {
    let before = letters(before);
    let mut raw: String = letters(raw).into_iter().collect();
    if raw.is_empty() { return String::new(); }
    let prev = before.last().copied();
    let mut prefix = String::new();
    if raw.chars().count() == 1 {
        if let Some(p) = prev { if !is_vowel(p) && p != 'ь' && p != 'ъ' { prefix.push(p); } }
    }
    if raw.ends_with("ться") { raw.truncate(raw.len() - "ться".len()); raw.push_str("ца"); }
    else if raw.ends_with("тся") { raw.truncate(raw.len() - "тся".len()); raw.push_str("ца"); }
    // непроизносимые согласные: «прелестный», «поздно», «солнце», «чувство»
    let raw = raw.replace("стн", "сн").replace("здн", "зн").replace("лнц", "нц").replace("вств", "ств");
    let src: Vec<char> = prefix.chars().chain(raw.chars()).collect();
    let has_prefix = !prefix.is_empty();
    let mut toks: Vec<String> = vec![];
    let mut seen = false;
    for i in 0..src.len() {
        let c = src[i];
        if c == 'ь' || c == 'ъ' {
            if c == 'ь' { soften_last(&mut toks); }
            continue;
        }
        if is_vowel(c) {
            let p = if i > 0 { Some(src[i - 1]) } else if has_prefix { None } else { prev };
            let iot_ctx = match p { None => !(i == 0 && has_prefix), Some(p) => is_vowel(p) || p == 'ь' || p == 'ъ' };
            if IOT.contains(c) && iot_ctx && (i > 0 || raw.chars().count() == 1) { toks.push("й".into()); }
            else if SOFTENS.contains(c) { soften_last(&mut toks); }
            let mut v = vowel_map(c);
            if seen { v = reduce(v); }
            seen = true;
            toks.push(v.to_string());
        } else {
            toks.push(c.to_string());
        }
    }
    for i in (0..toks.len()).rev() {
        let c0 = toks[i].chars().next().unwrap();
        if is_vowel(c0) { continue; }
        let nx = toks.get(i + 1).and_then(|t| t.chars().next());
        if nx.map_or(true, |n| VOICELESS.contains(n)) {
            let rest: String = toks[i].chars().skip(1).collect();
            toks[i] = format!("{}{}", devoice(c0), rest);
        }
    }
    let mut out = String::new();
    let mut prev_t: Option<&String> = None;
    for t in &toks { if prev_t != Some(t) { out.push_str(t); } prev_t = Some(t); }
    out
}

/// Ключ слова с ударением на гласной номер `stress` (с нуля).
pub fn exact_key(word: &str, stress: usize) -> String {
    let chars: Vec<char> = word.to_lowercase().chars().collect();
    let mut k = 0usize;
    for (i, c) in chars.iter().enumerate() {
        if is_vowel(*c) {
            if k == stress {
                let b: String = chars[..i].iter().collect();
                let r: String = chars[i..].iter().collect();
                return rhyme_key(&b, &r);
            }
            k += 1;
        }
    }
    String::new()
}

/// Ключ приблизительной рифмы: без мягкости, все согласные оглушены, без конечного «й».
pub fn approx_key(exact: &str) -> String {
    let mut seen = false;
    let mut s: Vec<char> = exact.chars().filter(|c| *c != '\'').map(|c| {
        if is_vowel(c) { let r = if seen && c != 'у' { 'ъ' } else { c }; seen = true; r } else { devoice(c) }
    }).collect();
    if s.len() > 2 && s.last() == Some(&'й') { s.pop(); }
    let mut out = String::new();
    for c in s { if out.chars().last() != Some(c) { out.push(c); } }
    out
}

pub struct RhymeIndex {
    exact: HashMap<String, Vec<u32>>,
    approx: HashMap<String, Vec<u32>>,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Level { Exact, Approx }

impl RhymeIndex {
    pub fn build(wc: &WordCollector) -> Self {
        let mut exact: HashMap<String, Vec<u32>> = HashMap::new();
        let mut approx: HashMap<String, Vec<u32>> = HashMap::new();
        let mut seen: std::collections::HashSet<&str> = std::collections::HashSet::new();
        for (i, w) in wc.all_words().iter().enumerate() {
            if !seen.insert(w.src.as_str()) { continue; } // омографы и повторы: оставляем частотный
            let key = exact_key(&w.src, w.get_stresses().0);
            if key.is_empty() { continue; }
            approx.entry(approx_key(&key)).or_default().push(i as u32);
            exact.entry(key).or_default().push(i as u32);
        }
        RhymeIndex { exact, approx }
    }

    /// Рифмы к слову по ключу: сначала точные, потом приблизительные; внутри — по частотности.
    pub fn lookup(&self, key: &str, limit: usize) -> Vec<(u32, Level)> {
        let mut out: Vec<(u32, Level)> = vec![];
        if let Some(v) = self.exact.get(key) { out.extend(v.iter().map(|&i| (i, Level::Exact))); }
        if let Some(v) = self.approx.get(&approx_key(key)) {
            let ex: std::collections::HashSet<u32> = out.iter().map(|x| x.0).collect();
            out.extend(v.iter().filter(|i| !ex.contains(i)).map(|&i| (i, Level::Approx)));
        }
        out.sort_by_key(|x| (x.1 == Level::Approx, x.0));
        out.truncate(limit);
        out
    }
}
