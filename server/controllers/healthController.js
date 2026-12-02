import { getDbState } from '../utils/db.js';

export async function getHealth(req, res) {
  res.json({
    status: 'ok',
    db: getDbState(),
  });
}
