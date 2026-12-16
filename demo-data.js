/* Clearly-labelled sample athlete for judges without a Hevy account yet.
   Same shape as GET /v1/workouts. Deterministic (seeded) so screenshots/tests match. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LoadGuardDemo = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  function demoWorkouts(now = Date.now()) {
    const D = 86400000;
    // [exercise, templateId, weekly top-set kg, reps, rpe] — 8 weeks of story
    const plans = {
      squat:   { title: 'Squat (Barbell)', id: 'tpl_squat', day: 1, sets: 4,
        weeks: [[120,5,7.5],[122.5,5,8],[125,5,8],[127.5,5,8.5],[130,4,9],[130,4,9],[132.5,3,9.5],[132.5,3,10]] },
      bench:   { title: 'Bench Press (Barbell)', id: 'tpl_bench', day: 2, sets: 4,
        weeks: [[85,5,8],[87.5,5,8.5],[87.5,4,9],[90,4,9],[90,3,9.5],[87.5,4,9],[90,3,9],[90,3,9.5]] },
      dead:    { title: 'Deadlift (Barbell)', id: 'tpl_dead', day: 4, sets: 3,
        weeks: [[150,5,6.5],[155,5,7],[160,5,7],[165,5,7.5],[170,5,7],[175,5,7.5],[180,5,7],[185,5,7.5]] },
      ohp:     { title: 'Overhead Press (Barbell)', id: 'tpl_ohp', day: 5, sets: 4,
        weeks: [[50,6,7],[52.5,5,7.5],[52.5,5,7],[52.5,6,7.5],[52.5,5,7],[52.5,5,7.5],[52.5,6,7],[52.5,5,7.5]] },
      row:     { title: 'Bent Over Row (Barbell)', id: 'tpl_row', day: 2, sets: 4,
        weeks: [[70,8,6.5],[72.5,8,7],[75,8,7],[77.5,7,7],[80,7,7],[82.5,7,7.5],[85,6,7.5],[85,7,7]] },
      rdl:     { title: 'Romanian Deadlift (Barbell)', id: 'tpl_rdl', day: 4, sets: 3,
        weeks: [[100,8,7],[102.5,8,7],[105,8,7.5],[107.5,8,7.5],[110,7,8],[112.5,7,8],[115,7,8],[117.5,7,8]] },
    };
    const workouts = [];
    for (let wk = 0; wk < 8; wk++) {
      const byDay = {};
      for (const p of Object.values(plans)) {
        const [kg, reps, rpe] = p.weeks[wk];
        const sets = [{ type: 'warmup', weight_kg: Math.round(kg * 0.5), reps: 5, rpe: null }];
        for (let i = 0; i < p.sets; i++)
          sets.push({ type: 'normal', weight_kg: i === 0 ? kg : Math.round(kg * 0.92 / 2.5) * 2.5,
                      reps: i === 0 ? reps : reps + 1, rpe: i === 0 ? rpe : Math.max(6, rpe - 1) });
        (byDay[p.day] ||= []).push({ exercise_template_id: p.id, title: p.title, sets });
      }
      for (const [day, exercises] of Object.entries(byDay)) {
        const date = new Date(now - ((7 - wk) * 7 + (6 - Number(day))) * D);
        workouts.push({
          id: `demo_w${wk}_d${day}`, title: ['Lower A', 'Upper A', 'Rest', 'Lower B', 'Upper B'][Number(day) - 1] || 'Session',
          start_time: date.toISOString(), end_time: new Date(date.getTime() + 65 * 60000).toISOString(),
          exercises,
        });
      }
    }
    return workouts.sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
  }
  return { demoWorkouts };
});
