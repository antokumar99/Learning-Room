import { simpleParser } from "mailparser";
import { SMTPServer } from "smtp-server";

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

/** A real SMTP server on this computer that keeps what it receives. */
export async function openMailbox(port: number) {
  const mails: Mail[] = [];
  const server = new SMTPServer({
    authOptional: true,
    disabledCommands: ["STARTTLS"],
    onData(stream, session, done) {
      simpleParser(stream).then((mail) => {
        mails.push({
          to: session.envelope.rcptTo.map((r) => r.address).join(","),
          subject: mail.subject ?? "",
          text: mail.text ?? "",
        });
        done();
      }, done);
    },
  });
  await new Promise<void>((resolve, reject) => {
    server.on("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  const sentTo = (email: string) => mails.filter((m) => m.to === email);
  return {
    sentTo,
    /** The link in the newest email to this address, waiting for it if needed. */
    async linkFor(email: string, count = 1): Promise<string> {
      for (let i = 0; i < 100 && sentTo(email).length < count; i++) await new Promise((r) => setTimeout(r, 50));
      const link = sentTo(email)[count - 1]?.text.match(/https?:\/\/\S+/)?.[0];
      if (!link) throw new Error(`No link was emailed to ${email}`);
      return link;
    },
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
