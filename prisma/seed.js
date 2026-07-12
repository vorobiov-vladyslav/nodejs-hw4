import bcrypt from 'bcrypt'

import prisma from './client.js'

const SALT_ROUNDS = 10

const users = [
  { username: 'ivan_petrenko', password: 'password123', name: 'Іван Петренко' },
  { username: 'olena_koval', password: 'secret456', name: 'Олена Коваль' },
]

const announcements = [
  {
    title: 'Продам ноутбук ASUS ROG',
    description: 'Ігровий ноутбук у відмінному стані, 16GB RAM, RTX 3060.',
    price: 32000,
    category: 'sale',
    contactInfo: '0991234567',
  },
  {
    title: 'Продам iPhone 14 Pro Max',
    description: 'Колір графіт, 256GB, повний комплект, гарантія діє.',
    price: 41000,
    category: 'sale',
    contactInfo: '0671112233',
  },
  {
    title: 'Здам квартиру в центрі міста',
    description: 'Двокімнатна квартира, свіжий ремонт, поряд метро.',
    price: 12000,
    category: 'service',
    contactInfo: '0501239988',
  },
  {
    title: 'Шукаю репетитора з англійської',
    description: 'Потрібен викладач для підготовки до IELTS, рівень B2.',
    price: 400,
    category: 'service',
    contactInfo: 'tutor@example.com',
  },
  {
    title: 'Робота курʼєром, гнучкий графік',
    description: 'Доставка замовлень по місту, оплата щотижня, велосипед свій.',
    price: 25000,
    category: 'job',
    contactInfo: '0633334455',
  },
  {
    title: 'Вакансія: Junior Node.js Developer',
    description: 'Розробка REST API на Express, навчання та менторство.',
    price: 35000,
    category: 'job',
    contactInfo: 'hr@example.com',
  },
  {
    title: 'Продам велосипед гірський',
    description: 'Алюмінієва рама, 27.5 колеса, 24 швидкості, стан хороший.',
    price: 8500,
    category: 'sale',
    contactInfo: '0987776655',
  },
  {
    title: 'Послуги сантехніка недорого',
    description: 'Установка та ремонт сантехніки, виклик у день звернення.',
    price: 600,
    category: 'service',
    contactInfo: '0664445566',
  },
  {
    title: 'Віддам кошенят у добрі руки',
    description: 'Троє пухнастих кошенят, привчені до лотка, безкоштовно.',
    price: 1,
    category: 'other',
    contactInfo: '0501112200',
  },
  {
    title: 'Продам ігрову приставку PlayStation 5',
    description: 'Версія з дисководом, два джойстики, кілька ігор у комплекті.',
    price: 21000,
    category: 'sale',
    contactInfo: '0731234500',
  },
  {
    title: 'Ремонт компʼютерів та ноутбуків',
    description: 'Діагностика безкоштовно, чистка, заміна термопасти, виїзд.',
    price: 350,
    category: 'service',
    contactInfo: '0959998877',
  },
  {
    title: 'Робота офіціантом у кафе',
    description: 'Центр міста, позмінний графік, чайові, харчування за рахунок.',
    price: 18000,
    category: 'job',
    contactInfo: '0688887766',
  },
]

async function main() {
  await prisma.refreshToken.deleteMany()
  await prisma.announcement.deleteMany()
  await prisma.user.deleteMany()

  const createdUsers = []
  for (const u of users) {
    const user = await prisma.user.create({
      data: {
        username: u.username,
        name: u.name,
        password: await bcrypt.hash(u.password, SALT_ROUNDS),
      },
    })
    createdUsers.push(user)
  }

  const DAY = 24 * 60 * 60 * 1000

  for (let i = 0; i < announcements.length; i += 1) {
    const createdAt = new Date(Date.now() - (announcements.length - i) * DAY)
    const owner = i < announcements.length / 2 ? createdUsers[0] : createdUsers[1]
    await prisma.announcement.create({
      data: { ...announcements[i], createdAt, userId: owner.id },
    })
  }

  console.log(
    `Seeded ${createdUsers.length} users and ${announcements.length} announcements.`,
  )
  console.log('Test credentials (username / password):')
  for (const u of users) {
    console.log(`  ${u.username} / ${u.password}`)
  }
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (error) => {
    console.error(error)
    await prisma.$disconnect()
    process.exit(1)
  })
