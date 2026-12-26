import type { OtpChannel, OtpPurpose } from '@supervista/contracts';
import type { Logger } from 'pino';

export type SendOtpInput = {
  identifier: string;
  channel: OtpChannel;
  purpose: OtpPurpose;
  code: string;
  expiresInSeconds: number;
};

export interface OtpDeliveryProvider {
  sendOtp(input: SendOtpInput): Promise<void>;
}

/**
 * Development placeholder provider — never logs the raw OTP code.
 * Refuses to initialize in production so real SMS/email adapters must be wired.
 */
export function createNoopDevOtpProvider(options: {
  nodeEnv: 'development' | 'test' | 'production';
  logger: Logger;
}): OtpDeliveryProvider {
  if (options.nodeEnv === 'production') {
    throw new Error(
      'NoopDevOtpProvider cannot be used in production. Configure a real SMS/email OTP delivery provider.',
    );
  }

  return {
    async sendOtp(input: SendOtpInput): Promise<void> {
      options.logger.debug(
        {
          channel: input.channel,
          purpose: input.purpose,
          expiresInSeconds: input.expiresInSeconds,
        },
        'otp_delivery_noop_dev',
      );
    },
  };
}
