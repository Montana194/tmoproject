import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Officers from './Officers';
import { createOfficer, listOfficers } from '../api/officers';

jest.mock('../api/officers', () => ({ createOfficer: jest.fn(), listOfficers: jest.fn(), updateOfficer: jest.fn(), deleteOfficer: jest.fn() }));
jest.mock('../api/client', () => ({ errorMessage: error => error.response?.data?.message || 'Request failed' }));

beforeEach(() => {
  jest.clearAllMocks();
  listOfficers.mockResolvedValue({ data: { data: [], total: 0, current_page: 1, last_page: 1 } });
});

function fillOfficer() {
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Test Officer' } });
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'officer@example.test' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Example-password-123' } });
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'Example-password-123' } });
}

test('validates the form, creates an officer, then clears password fields', async () => {
  createOfficer.mockResolvedValue({ data: { data: { id: 3, name: 'Test Officer', role: 'officer' } } });
  render(<Officers />);
  fireEvent.click(screen.getByRole('button', { name: /Add TMO officer/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Create officer' }));
  expect(createOfficer).not.toHaveBeenCalled();
  expect(screen.getByText('Enter the officer’s full name.')).toBeInTheDocument();
  fillOfficer();
  fireEvent.click(screen.getByRole('button', { name: 'Create officer' }));
  expect(await screen.findByText(/Test Officer was added/)).toBeInTheDocument();
  expect(createOfficer).toHaveBeenCalledWith({ name: 'Test Officer', email: 'officer@example.test', password: 'Example-password-123', password_confirmation: 'Example-password-123' });
  fireEvent.click(screen.getByRole('button', { name: /Add TMO officer/ }));
  expect(screen.getByLabelText('Password')).toHaveValue('');
  expect(screen.getByLabelText('Confirm password')).toHaveValue('');
});

test('shows server validation errors without claiming an officer was created', async () => {
  createOfficer.mockRejectedValue({ response: { data: { message: 'Validation failed', errors: { email: ['This email is already registered.'] } } } });
  render(<Officers />);
  fireEvent.click(screen.getByRole('button', { name: /Add TMO officer/ }));
  fillOfficer();
  fireEvent.click(screen.getByRole('button', { name: 'Create officer' }));
  expect(await screen.findByText('This email is already registered.')).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Create officer' })).toBeEnabled());
  expect(screen.queryByText(/was added as a TMO officer/)).not.toBeInTheDocument();
});
