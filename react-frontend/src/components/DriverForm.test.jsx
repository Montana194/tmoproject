import { validateDriver } from './DriverForm';
test('validates missing values, phone and future birth dates', () => {
  expect(Object.keys(validateDriver({}))).toHaveLength(6);
  const valid = { first_name: 'Maria', last_name: 'Santos', phone: '09171234567', license_number: 'N01-23-123456', address: 'Bongabong', date_of_birth: '1995-03-20' };
  expect(validateDriver(valid)).toEqual({});
  expect(validateDriver({ ...valid, phone: '123' })).toHaveProperty('phone');
  expect(validateDriver({ ...valid, date_of_birth: '2999-01-01' })).toHaveProperty('date_of_birth');
  expect(validateDriver({ ...valid, license_number: 'bad license!' })).toHaveProperty('license_number');
});
