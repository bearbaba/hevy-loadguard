// Writes ONE user-approved change: sets the top working set of the matching
// exercise in the user's most recent routine containing it. Called only after
// explicit approval in the UI; BLOCK verdicts never reach here.
const { hevyFetch } = require('./_hevy');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { exerciseId, toKg } = req.body || {};
  if (!exerciseId || !(toKg > 0)) return res.status(400).json({ error: 'exerciseId and toKg required' });
  const list = await hevyFetch(req, res, '/routines?page=1&pageSize=10');
  if (list.status !== 200) return res.status(list.status).json(list.body);
  const routine = (list.body.routines || []).find(r =>
    (r.exercises || []).some(e => e.exercise_template_id === exerciseId));
  if (!routine) return res.status(404).json({ error: 'no routine contains this exercise yet — add it in Hevy first' });
  const exercises = routine.exercises.map(e => {
    if (e.exercise_template_id !== exerciseId) return e;
    let done = false;
    const sets = (e.sets || []).map(s => {
      if (!done && s.type !== 'warmup') { done = true; return { ...s, weight_kg: toKg }; }
      return s;
    });
    return { ...e, sets };
  });
  const put = await hevyFetch(req, res, `/routines/${routine.id}`, {
    method: 'PUT',
    body: JSON.stringify({ routine: { title: routine.title, folder_id: routine.folder_id ?? null, notes: routine.notes ?? null, exercises } }),
  });
  if (put.status !== 200) return res.status(put.status).json(put.body);
  res.json({ ok: true, routine: routine.title });
};
