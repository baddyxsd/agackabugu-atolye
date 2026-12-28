declare module "nodemailer" {
  type TransportOptions = {
    host: string;
    port: number;
    secure: boolean;
    auth: { user: string; pass: string };
  };
  type MessageOptions = { from: string; to: string; subject: string; text: string };
  type Transporter = {
    sendMail(message: MessageOptions): Promise<unknown>;
    close(): void;
  };
  const nodemailer: { createTransport(options: TransportOptions): Transporter };
  export default nodemailer;
}
