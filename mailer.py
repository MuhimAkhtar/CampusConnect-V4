"""Sends the code emails. Vercel stops threads after the answer, so this waits for the mail server."""
import os
import smtplib
import ssl
from email.mime.text import MIMEText
from html import escape

from helpers import ON_VERCEL


def send_code(to, name, code, reset=False):
    user, password = os.environ.get('MAIL_USERNAME', ''), os.environ.get('MAIL_PASSWORD', '')
    if not password:
        if not ON_VERCEL:
            print(f'[local] code for {to}: {code}')
            return True
        print('Email skipped: MAIL_PASSWORD is not set.')
        return False
    what = 'Reset your password' if reset else 'Confirm your email'
    msg = MIMEText(f"""<body style="margin:0;background:#eaf0f4;font-family:Arial,sans-serif;color:#10202e">
<div style="max-width:520px;margin:32px auto;background:#fff;border-radius:20px;overflow:hidden">
<div style="background:#10202e;color:#fff;padding:24px 32px;font-size:20px;font-weight:bold">CampusConnect</div>
<div style="padding:32px"><h2 style="margin:0 0 12px">{what}</h2><p>Hi {escape(name)}, here is your code:</p>
<p style="font-size:40px;font-weight:bold;letter-spacing:10px;margin:24px 0;color:#d93a17">{code}</p>
<p style="color:#516271">It works for 10 minutes. If you did not ask for it, ignore this email.</p></div></div></body>""", 'html')
    msg['Subject'] = f'{code} is your CampusConnect code'
    msg['From'] = os.environ.get('MAIL_FROM', 'CampusConnect <noreply@cuiconnect.app>')
    msg['To'] = to
    login = user.lower()
    host = 'smtp.gmail.com'
    if 'comsats.edu.pk' in login or 'office365' in login:
        host = 'smtp.office365.com'
    elif 'brevo' in login or 'sib' in login:
        host = 'smtp-relay.brevo.com'
    try:
        with smtplib.SMTP(host, 587, timeout=20) as server:
            server.starttls(context=ssl.create_default_context())
            server.login(user, password)
            server.sendmail(user, to, msg.as_string())
        return True
    except (smtplib.SMTPException, OSError) as e:
        print(f'Email error: {type(e).__name__}')
        return False
