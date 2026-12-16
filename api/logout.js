module.exports = (req, res) => {
  res.setHeader('Set-Cookie', 'lg_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0');
  res.json({ ok: true });
};
