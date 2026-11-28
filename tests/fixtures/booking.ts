import { randomUUID } from 'node:crypto';
import { expect, test as base } from '@playwright/test';

type Booking = {
  bookingid: number;
  roomid: number;
  firstname: string;
  lastname: string;
  bookingdates: { checkin: string; checkout: string };
};

type BookingFixture = {
  roomId: number;
  guest: { firstName: string; lastName: string; email: string; phone: string };
  dates: Booking['bookingdates'];
  findOwned: () => Promise<Booking[]>;
};

export const test = base.extend<{ booking: BookingFixture }>({
  booking: async ({ request }, use) => {
    const auth = await request.post('http://127.0.0.1:3004/auth/login', {
      data: { username: 'admin', password: 'password' },
      maxRedirects: 0,
    });
    expect(auth.status(), 'Local demo admin login').toBe(200);

    const date = new Date();
    date.setUTCDate(date.getUTCDate() + 30);
    const checkin = date.toISOString().slice(0, 10);
    date.setUTCDate(date.getUTCDate() + 2);
    const checkout = date.toISOString().slice(0, 10);
    const dates = { checkin, checkout };

    const roomsResponse = await request.get('http://127.0.0.1:3001/room/', {
      params: dates,
      maxRedirects: 0,
    });
    expect(roomsResponse.status(), 'Read available rooms').toBe(200);
    const { rooms } = (await roomsResponse.json()) as { rooms: { roomid: number }[] };
    expect(rooms.length, 'The local demo needs at least one available room').toBeGreaterThan(0);
    const roomId = rooms[0].roomid;

    const marker = randomUUID().replaceAll('-', '').slice(0, 24);
    const guest = {
      firstName: 'Portfolio',
      lastName: `Run${marker}`,
      email: `booking-${marker}@example.test`,
      phone: '55501012345',
    };

    const bookingUrl = 'http://127.0.0.1:3000/booking/';
    const list = async () => {
      const response = await request.get(bookingUrl, {
        params: { roomid: roomId },
        maxRedirects: 0,
      });
      expect(response.status(), 'Read bookings independently of the browser').toBe(200);
      return ((await response.json()) as { bookings: Booking[] }).bookings;
    };
    const owns = (row: Booking) =>
      row.roomid === roomId && row.firstname === guest.firstName && row.lastname === guest.lastName;
    const findOwned = async () => (await list()).filter(owns);

    const before = await list();
    expect(before.filter(owns), 'Run marker must be unused before the test').toEqual([]);
    try {
      await use({ roomId, guest, dates, findOwned });
    } finally {
      for (const row of await findOwned()) {
        expect(Number.isSafeInteger(row.bookingid) && row.bookingid > 0).toBe(true);
        const response = await request.delete(bookingUrl + row.bookingid, { maxRedirects: 0 });
        expect(response.status(), 'Delete the reservation owned by this run').toBe(202);
      }
      const after = await list();
      expect(after.filter(owns), 'Owned reservations remaining after cleanup').toEqual([]);
      expect(after.map(row => row.bookingid), 'Pre-existing bookings must survive cleanup')
        .toEqual(expect.arrayContaining(before.map(row => row.bookingid)));
    }
  },
});

export { expect } from '@playwright/test';
