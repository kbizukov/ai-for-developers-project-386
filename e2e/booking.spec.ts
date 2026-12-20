import { expect, test } from '@playwright/test'

test('owner creates a meeting type and a guest books a free slot', async ({ page }) => {
  const suffix = Date.now()
  const title = `Консультация ${suffix}`
  const guestName = 'Иван Петров'
  const guestEmail = `guest-${suffix}@example.com`

  await page.goto('/owner')
  await page.getByLabel('Название').fill(title)
  await page.getByLabel('Описание').fill('Разбор задачи по созвону')
  await page.getByLabel('Длительность, минут').fill('45')
  await page.getByRole('button', { name: 'Создать тип встречи' }).click()
  await expect(page.locator('li', { hasText: title })).toBeVisible()

  await page.goto('/')
  const typeItem = page.locator('li', { hasText: title })
  await expect(typeItem).toContainText('Разбор задачи по созвону')
  await expect(typeItem).toContainText('45 мин')
  await typeItem.getByRole('button', { name: 'Выбрать' }).click()
  await expect(page.getByText(`Свободное время: ${title}`)).toBeVisible()

  const slotsList = page.locator('section[aria-live="polite"] ol')
  await expect(slotsList).toBeVisible()
  const firstDay = slotsList.locator(':scope > li', { has: page.getByRole('button') }).first()
  const dayLabel = (await firstDay.locator('h3').textContent())?.trim() ?? ''
  const slot = firstDay.getByRole('button').first()
  const slotName = (await slot.textContent())?.trim() ?? ''
  const startTime = slotName.split('–')[0]
  await slot.click()

  await expect(page.getByRole('heading', { name: 'Запись на звонок' })).toBeVisible()
  await page.getByLabel('Имя').fill(guestName)
  await page.getByLabel('Email').fill(guestEmail)
  await page.getByRole('button', { name: 'Записаться' }).click()

  await expect(page.getByText('Вы записаны')).toBeVisible()
  const confirmation = page.locator('dl')
  await expect(confirmation).toContainText(title)
  await expect(confirmation).toContainText(dayLabel)
  await expect(confirmation).toContainText(`${startTime} МСК`)
  await expect(confirmation).toContainText(guestName)
  await expect(confirmation).toContainText(guestEmail)

  await page.goto('/owner')
  const bookingItem = page.locator('li', { hasText: guestEmail })
  await expect(bookingItem).toContainText(title)
  await expect(bookingItem).toContainText(`${startTime} МСК`)
  await expect(bookingItem).toContainText(guestName)

  await page.goto('/')
  await page.locator('li', { hasText: title }).getByRole('button', { name: 'Выбрать' }).click()
  await expect(slotsList).toBeVisible()
  const bookedDay = slotsList.locator(':scope > li', { hasText: dayLabel })
  await expect(bookedDay).toHaveCount(1)
  await expect(bookedDay.getByRole('button', { name: slotName, exact: true })).toHaveCount(0)
})
