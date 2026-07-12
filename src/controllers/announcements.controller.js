import prisma from '../../prisma/client.js'

const PER_PAGE = 10

export const listAnnouncements = async (req, res) => {
  const { search, sort, page } = req.query

  const currentPage = Number(page) > 0 ? Number(page) : 1
  const skip = (currentPage - 1) * PER_PAGE

  const orderBy = { createdAt: sort === 'oldest' ? 'asc' : 'desc' }

  let data
  let total
  if (search) {
    const term = search.toLowerCase()
    const all = await prisma.announcement.findMany({ orderBy })
    const filtered = all.filter((a) => a.title.toLowerCase().includes(term))
    total = filtered.length
    data = filtered.slice(skip, skip + PER_PAGE)
  } else {
    ;[data, total] = await Promise.all([
      prisma.announcement.findMany({ orderBy, skip, take: PER_PAGE }),
      prisma.announcement.count(),
    ])
  }

  res.json({
    data,
    pagination: {
      total,
      page: currentPage,
      totalPages: Math.ceil(total / PER_PAGE),
      perPage: PER_PAGE,
    },
  })
}

export const getAnnouncement = async (req, res) => {
  const id = Number(req.params.id)
  const announcement = await prisma.announcement.findUniqueOrThrow({
    where: { id },
  })
  res.json(announcement)
}

export const createAnnouncement = async (req, res) => {
  const announcement = await prisma.announcement.create({
    data: { ...req.body, userId: req.user.id },
  })
  res.status(201).json(announcement)
}

export const updateAnnouncement = async (req, res) => {
  const id = Number(req.params.id)

  const existing = await prisma.announcement.findUniqueOrThrow({ where: { id } })
  if (existing.userId !== req.user.id) {
    return res.status(403).json({ error: 'Access denied' })
  }

  const announcement = await prisma.announcement.update({
    where: { id },
    data: req.body,
  })
  res.json(announcement)
}

export const deleteAnnouncement = async (req, res) => {
  const id = Number(req.params.id)

  const existing = await prisma.announcement.findUniqueOrThrow({ where: { id } })
  if (existing.userId !== req.user.id) {
    return res.status(403).json({ error: 'Access denied' })
  }

  await prisma.announcement.delete({ where: { id } })
  res.status(204).end()
}
