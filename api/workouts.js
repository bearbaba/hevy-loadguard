const { hevyFetch, getSession } = require('./_hevy');
module.exports = async (req, res) => {
  const s = getSession(req);
  if (!s) return res.status(401).json({ error: 'not connected' });
  const workouts = [];
  for (let page = 1; page <= 10; page++) {           // up to 100 most recent workouts
    const { status, body } = await hevyFetch(req, res, `/workouts?page=${page}&pageSize=10`);
    if (status !== 200) return res.status(status).json(body);
    workouts.push(...(body.workouts || []));
    if (page >= (body.page_count || 1)) break;
  }
  res.json({ username: s.username, workouts });
};
