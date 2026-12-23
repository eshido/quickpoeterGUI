// Отладка индекса рифм: слово[:ударение] в каждой строке stdin.
use quickpoeter::finder::WordCollector;
use quickpoeter::rhyme_index::{exact_key, RhymeIndex};
use std::io::BufRead;
fn main() {
    let wc = WordCollector::default();
    let t = std::time::Instant::now();
    let idx = RhymeIndex::build(&wc);
    eprintln!("index: {:?}, words {}", t.elapsed(), wc.all_words().len());
    if std::env::var("QP_DUMP").is_ok() {
        for w in wc.all_words().iter().step_by(97) { let s = w.get_stresses().0; println!("{}\t{}\t{}", w.src, s, exact_key(&w.src, s)); }
        return;
    }
    for line in std::io::stdin().lock().lines() {
        let w = line.unwrap().trim().to_lowercase();
        let st = wc.get_stress_variants(&w).first().copied().unwrap_or(0);
        let key = exact_key(&w, st);
        let r: Vec<String> = idx.lookup(&key, 40).into_iter().map(|(i, l)| format!("{}{}", wc.all_words()[i as usize].src, if l == quickpoeter::rhyme_index::Level::Exact { "" } else { "~" })).filter(|s| s.trim_end_matches('~') != w).collect();
        println!("{} [{}]: {}", w, key, r.join(", "));
    }
}
// dump: QP_DUMP=N печатает «слово\tударение\tключ» для каждой 97-й формы
#[allow(dead_code)]
fn _unused() {}
