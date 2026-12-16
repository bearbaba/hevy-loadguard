const { tokenRequest, setSession } = require('../_hevy');
module.exports = async (req, res) => {
  const { code, error } = req.query;
  if (error || !code) return res.redirect('/?connected=0');
  try {
    const t = await tokenRequest({ grant_type: 'authorization_code', code });
    setSession(res, { access_token: t.access_token, refresh_token: t.refresh_token, user_id: t.user_id, username: t.username });
    res.redirect('/?connected=1');
  } catch { res.redirect('/?connected=0'); }
};
