import { expect, test } from './fixtures/booking';

test('a guest can reserve a room and the booking API returns the saved reservation', async ({
  page,
  booking,
}) => {
  const { roomId, guest, dates } = booking;
  const query = new URLSearchParams(dates);
  await page.goto(`/reservation/${roomId}?${query}`);
  await page.getByRole('button', { name: 'Reserve Now' }).click();
  await page.getByRole('textbox', { name: 'Firstname' }).fill(guest.firstName);
  await page.getByRole('textbox', { name: 'Lastname' }).fill(guest.lastName);
  await page.getByRole('textbox', { name: 'Email' }).fill(guest.email);
  await page.getByRole('textbox', { name: 'Phone' }).fill(guest.phone);

  const [submitted] = await Promise.all([
    page.waitForResponse(response =>
      new URL(response.url()).pathname === '/ui-api/booking' && response.request().method() === 'POST',
    ),
    page.getByRole('button', { name: 'Reserve Now' }).click(),
  ]);

  expect(submitted.status()).toBe(201);
  await expect(page.getByRole('heading', { name: 'Booking Confirmed' })).toBeVisible();
  const persisted = await booking.findOwned();
  expect(persisted).toHaveLength(1);
  expect(persisted[0].bookingdates).toEqual(dates);
});
