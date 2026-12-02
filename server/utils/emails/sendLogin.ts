import LoginTemplate from '~~/emails/login.vue';
import { render } from '@vue-email/render';
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2"
import { loginEmailBase } from './loginEmailBase'

const sesClient = new SESv2Client({ region: "us-east-2" });
const subject = "Here's your login passcode";

export async function sendLogin(email: String, otp: String): void  {
  const runtime = useRuntimeConfig();
  const url = loginEmailBase(runtime.BASEURL, process.env.BETTER_AUTH_URL);

  const html = await render(LoginTemplate, {
    otp,
    url,
  });

  const text = await render(LoginTemplate, {
    otp,
    url,
  }, {
      plainText: true,
  });

  const sendEmailCommand = new SendEmailCommand({
      FromEmailAddress: runtime.EMAIL_SOURCE_ADDRESS,
      Destination: { 
        ToAddresses: [email] 
      }, 
      Content: {
        Simple: {
          Subject: {
            Charset: "UTF-8",
            Data: subject
          },
          Body: {
            Html: {
              Charset: "UTF-8",
              Data: html
            },
            Text: {
              Charset: "UTF-8",
              Data: text
            }
          }
        }
      }
  });
  const res = await sesClient.send(sendEmailCommand)
}
