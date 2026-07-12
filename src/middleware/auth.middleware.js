import jwt from 'jsonwebtoken'
import createHttpError from 'http-errors'

export const authenticate = (req, res, next) => {
  const header = req.headers.authorization || ''
  const [scheme, token] = header.split(' ')

  if (scheme !== 'Bearer' || !token) {
    throw createHttpError(401, 'No token provided')
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    req.user = { id: decoded.id, username: decoded.username }
    next()
  } catch {
    throw createHttpError(401, 'Invalid or expired token')
  }
}
