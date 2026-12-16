import { describe, expect, it, vi } from 'vitest';
import { withTestNumbers, type OtpService } from '../src/services/otp.js';

describe('beta test numbers', () => {
  const real: OtpService = { send: vi.fn(async () => {}), check: vi.fn(async () => false) };
  const otp = withTestNumbers(real, { code: '246810', phones: ['9876543210', '+919123456789'] });

  it('signs listed numbers in with the fixed code and sends no SMS', async () => {
    await otp.send('+919876543210');
    await otp.send('+919123456789');
    expect(real.send).not.toHaveBeenCalled();
    expect(await otp.check('+919876543210', '246810')).toBe(true);
    expect(await otp.check('+919876543210', '111111')).toBe(false);
  });

  it('sends every other number to the real service', async () => {
    await otp.send('+919000000000');
    expect(real.send).toHaveBeenCalledWith('+919000000000');
    expect(await otp.check('+919000000000', '246810')).toBe(false);
  });

  it('is off when not configured', () => {
    expect(withTestNumbers(real, null)).toBe(real);
  });
});
