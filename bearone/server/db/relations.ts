import { relations } from 'drizzle-orm'
import { products, productCategories, projects, spaces, spaceProducts, generations, users } from './schema'

export const productCategoriesRelations = relations(productCategories, ({ many }) => ({
  products: many(products),
}))

export const productsRelations = relations(products, ({ one }) => ({
  category: one(productCategories, {
    fields: [products.categoryId],
    references: [productCategories.id],
  }),
}))

export const projectsRelations = relations(projects, ({ one, many }) => ({
  user: one(users, {
    fields: [projects.userId],
    references: [users.id],
  }),
  spaces: many(spaces),
}))

export const spacesRelations = relations(spaces, ({ one, many }) => ({
  project: one(projects, {
    fields: [spaces.projectId],
    references: [projects.id],
  }),
  spaceProducts: many(spaceProducts),
  generations: many(generations),
}))

export const spaceProductsRelations = relations(spaceProducts, ({ one }) => ({
  space: one(spaces, {
    fields: [spaceProducts.spaceId],
    references: [spaces.id],
  }),
  product: one(products, {
    fields: [spaceProducts.productId],
    references: [products.id],
  }),
}))

export const generationsRelations = relations(generations, ({ one }) => ({
  space: one(spaces, {
    fields: [generations.spaceId],
    references: [spaces.id],
  }),
}))
