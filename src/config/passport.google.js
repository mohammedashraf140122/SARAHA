const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const crypto = require('crypto');
const User = require('../models/user.model');

let googleStrategyEnabled = false;

function isGoogleAuthConfigured() {
  return googleStrategyEnabled;
}

function configureGoogleStrategy() {
  const clientID = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const callbackURL = process.env.GOOGLE_CALLBACK_URL;

  if (!clientID || !clientSecret || !callbackURL) {
    googleStrategyEnabled = false;
    return false;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID,
        clientSecret,
        callbackURL,
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const googleId = profile.id;
          const email = (profile.emails && profile.emails[0] && profile.emails[0].value) || null;
          if (!email) {
            return done(new Error('Google account has no email'), null);
          }

          let user = await User.findOne({ googleId });
          if (user) {
            return done(null, user);
          }

          user = await User.findOne({ email });
          if (user) {
            user.googleId = googleId;
            user.isEmailConfirmed = true;
            await user.save();
            return done(null, user);
          }

          const rawBase =
            (profile.displayName && profile.displayName.replace(/\s+/g, '_')) ||
            email.split('@')[0];
          const baseName = rawBase.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20) || 'user';
          let userName = `${baseName}_${googleId.slice(-6)}`;
          let suffix = 0;
          while (await User.findOne({ userName })) {
            suffix += 1;
            userName = `${baseName}_${googleId.slice(-6)}_${suffix}`;
          }

          const randomPassword = crypto.randomBytes(32).toString('hex');

          user = await User.create({
            userName,
            email,
            password: randomPassword,
            googleId,
            isEmailConfirmed: true,
          });

          return done(null, user);
        } catch (err) {
          return done(err, null);
        }
      }
    )
  );

  googleStrategyEnabled = true;
  return true;
}

module.exports = { configureGoogleStrategy, isGoogleAuthConfigured };
