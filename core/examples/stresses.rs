// Отладочная утилита: читает слова из stdin (по одному в строке), печатает JSON с вариантами ударения.
use quickpoeter::finder::WordCollector;
use std::io::BufRead;

fn main() {
    let wc = WordCollector::default();
    let mut out = vec![];
    for line in std::io::stdin().lock().lines() {
        let w = line.unwrap().trim().to_lowercase();
        if w.is_empty() { continue; }
        let v = wc.get_stress_variants(&w);
        out.push(format!("\"{}\":{:?}", w, v));
    }
    println!("{{{}}}", out.join(","));
}
