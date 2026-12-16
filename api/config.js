module.exports = (req, res) => res.json({ clientId: (process.env.HEVY_CLIENT_ID || '').trim() || null });
