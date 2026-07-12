import { celebrate, Joi, Segments } from 'celebrate'

const CATEGORIES = ['sale', 'service', 'job', 'other']

const titleRule = Joi.string().min(5).max(100)
const descriptionRule = Joi.string().min(10)
const priceRule = Joi.number().positive()
const categoryRule = Joi.string().valid(...CATEGORIES)
const contactInfoRule = Joi.string().min(5)

export const listAnnouncementsValidator = celebrate({
  [Segments.QUERY]: Joi.object({
    search: Joi.string().allow('').optional(),
    sort: Joi.string().valid('newest', 'oldest').optional(),
    page: Joi.number().integer().greater(0).optional(),
  }),
})

export const getAnnouncementValidator = celebrate({
  [Segments.PARAMS]: Joi.object({
    id: Joi.number().integer().required(),
  }),
})

export const createAnnouncementValidator = celebrate({
  [Segments.BODY]: Joi.object({
    title: titleRule.required(),
    description: descriptionRule.required(),
    price: priceRule.required(),
    category: categoryRule.required(),
    contactInfo: contactInfoRule.required(),
  }),
})

export const updateAnnouncementValidator = celebrate({
  [Segments.PARAMS]: Joi.object({
    id: Joi.number().integer().required(),
  }),
  [Segments.BODY]: Joi.object({
    title: titleRule,
    description: descriptionRule,
    price: priceRule,
    category: categoryRule,
    contactInfo: contactInfoRule,
  }).min(1),
})

export const deleteAnnouncementValidator = celebrate({
  [Segments.PARAMS]: Joi.object({
    id: Joi.number().integer().required(),
  }),
})
