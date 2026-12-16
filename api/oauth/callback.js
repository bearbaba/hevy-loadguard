const { tokenRequest, setSession } = require('../_hevy');
module.exports = async (req, res) => {
  const { code, error } = req.query;
  if (error || !code) return res.redirect('/?connected=0&reason=' + encodeURIComponent(error || 'no_code'));
  // redirect_uri must repeat the exact URI used in the authorize step.
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const redirect_uri = `${proto}://${host}/api/oauth/callback`;
  try {
    const t = await tokenRequest({ grant_type: 'authorization_code', code, redirect_uri });
    setSession(res, { access_token: t.access_token, refresh_token: t.refresh_token, user_id: t.user_id, username: t.username });
    res.redirect('/?connected=1');
  } catch (e) {
    console.error('oauth callback failed:', e.message);
    res.redirect('/?connected=0&reason=' + encodeURIComponent(e.message.slice(0, 80)));
  }
};
