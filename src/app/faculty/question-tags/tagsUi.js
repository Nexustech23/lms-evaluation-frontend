// Pure helpers for the faculty "Tag questions" screen, kept separate so they can be tested.
export const BLOOM = [[1, 'Remember'], [2, 'Understand'], [3, 'Apply'], [4, 'Analyse'], [5, 'Evaluate'], [6, 'Create']];
export const DIFFICULTY = ['easy', 'medium', 'hard'];

export function statusLabel(paper) {
  if (paper.tagged_by === 'faculty') return 'Tagged by you';
  if (paper.tagged_by === 'demo_fill') return 'Auto-tagged';
  return 'Not tagged';
}

export function filterPapers(papers, search = '', status = 'all') {
  const needle = search.trim().toLowerCase();
  return papers.filter(p => (!needle || `${p.name} ${p.course}`.toLowerCase().includes(needle))
    && (status === 'all' || (status === 'untagged' ? p.tagged_by !== 'faculty' : p.tagged_by === 'faculty')));
}

export function editable(questions) {
  return questions.map(q => ({ id: q.id, bloom_level: q.bloom ?? null, difficulty: q.difficulty ?? null, topic: q.topic ?? '', unit: q.unit ?? '' }));
}

export function payload(rows) {
  return rows.map(r => ({ id: r.id, bloom_level: r.bloom_level ? Number(r.bloom_level) : null, difficulty: r.difficulty || null,
    topic: r.topic?.trim() || null, unit: r.unit?.trim() || null }));
}

export function changed(rows, saved) {
  return JSON.stringify(payload(rows)) !== JSON.stringify(payload(saved));
}

export function progress(rows) {
  const done = rows.filter(r => r.bloom_level && r.difficulty).length;
  return { done, total: rows.length };
}
