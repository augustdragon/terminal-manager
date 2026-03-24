import { Router } from 'express';
import type { WTSettingsService } from '../services/wt-settings.js';
import { BUILTIN_SCHEMES } from '../data/builtin-schemes.js';

export const schemesRouter = Router();

schemesRouter.get('/', async (req, res, next) => {
  try {
    const wtSettings = req.app.locals.wtSettings as WTSettingsService;
    const userSchemes = await wtSettings.getSchemes();

    // Append builtin schemes whose names aren't already in the user list.
    // User-customized versions take precedence over builtins.
    const userNames = new Set(userSchemes.map((s) => s.name));
    const missing = BUILTIN_SCHEMES.filter((s) => !userNames.has(s.name));

    res.json([...userSchemes, ...missing]);
  } catch (err) {
    next(err);
  }
});
