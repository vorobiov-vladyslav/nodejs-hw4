import { randomUUID } from 'node:crypto'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import createHttpError from 'http-errors'

import prisma from '../../prisma/client.js'

const ACCESS_EXPIRES = '15m'
const REFRESH_EXPIRES = '7d'
const SALT_ROUNDS = 10
const REFRESH_COOKIE = 'refreshToken'

const cookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 24 * 60 * 60 * 1000,
}

const signAccessToken = (user) =>
  jwt.sign({ id: user.id, username: user.username }, process.env.JWT_SECRET, {
    expiresIn: ACCESS_EXPIRES,
  })

const signRefreshToken = (user) =>
  jwt.sign(
    { id: user.id, username: user.username, jti: randomUUID() },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: REFRESH_EXPIRES },
  )

const publicUser = (user) => {
  const { password, ...rest } = user
  return rest
}

export const register = async (req, res) => {
  const { username, password, name } = req.body

  const existing = await prisma.user.findUnique({ where: { username } })
  if (existing) {
    throw createHttpError(409, 'User with this username already exists')
  }

  const hash = await bcrypt.hash(password, SALT_ROUNDS)
  const user = await prisma.user.create({
    data: { username, password: hash, name },
  })

  const accessToken = signAccessToken(user)
  const refreshToken = signRefreshToken(user)
  await prisma.refreshToken.create({
    data: { token: refreshToken, userId: user.id },
  })

  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions)
  res.status(201).json({
    user: { id: user.id, username: user.username, name: user.name },
    accessToken,
    refreshToken,
  })
}

export const login = async (req, res) => {
  const { username, password } = req.body

  const user = await prisma.user.findUnique({ where: { username } })
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw createHttpError(401, 'Invalid credentials')
  }

  const accessToken = signAccessToken(user)
  const refreshToken = signRefreshToken(user)

  await prisma.refreshToken.deleteMany({ where: { userId: user.id } })
  await prisma.refreshToken.create({
    data: { token: refreshToken, userId: user.id },
  })

  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions)
  res.json({
    user: { id: user.id, username: user.username, name: user.name },
    accessToken,
    refreshToken,
  })
}

export const refresh = async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken
  if (!token) {
    throw createHttpError(401, 'Refresh token not provided')
  }

  let payload
  try {
    payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET)
  } catch {
    throw createHttpError(401, 'Invalid or expired refresh token')
  }

  const stored = await prisma.refreshToken.findFirst({ where: { token } })
  if (!stored) {
    throw createHttpError(401, 'Refresh token not recognized')
  }

  await prisma.refreshToken.delete({ where: { id: stored.id } })

  const user = { id: payload.id, username: payload.username }
  const accessToken = signAccessToken(user)
  const refreshToken = signRefreshToken(user)
  await prisma.refreshToken.create({
    data: { token: refreshToken, userId: payload.id },
  })

  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions)
  res.json({ accessToken, refreshToken })
}

export const logout = async (req, res) => {
  await prisma.refreshToken.deleteMany({ where: { userId: req.user.id } })
  res.clearCookie(REFRESH_COOKIE)
  res.json({ message: 'Logged out successfully' })
}

export const me = async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } })
  if (!user) {
    throw createHttpError(404, 'User not found')
  }
  res.json(publicUser(user))
}
