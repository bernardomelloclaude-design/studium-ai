"""Owner tools for Studium AI accounts.

Usage (from the backend folder, with the venv active):
  python admin.py users                 # list every account
  python admin.py pro   someone@mail.com  # upgrade to Pro (after WhatsApp payment)
  python admin.py free  someone@mail.com  # downgrade back to Free
"""
import sys
import db

db.init_db()

if len(sys.argv) < 2 or sys.argv[1] not in {"users", "pro", "free"}:
    print(__doc__)
    sys.exit(1)

cmd = sys.argv[1]
if cmd == "users":
    users = db.list_users()
    if not users:
        print("No accounts yet.")
    for u in users:
        plan = "PRO " if u["is_pro"] else "free"
        print(f"{u['id']:>4}  {plan}  {u['email']:<35} {u['name']:<20} {u['created_at']}")
else:
    if len(sys.argv) < 3:
        print("Missing email. Example: python admin.py pro someone@mail.com")
        sys.exit(1)
    email = sys.argv[2]
    if db.set_pro(email, cmd == "pro"):
        print(f"✅ {email} is now {'Pro' if cmd == 'pro' else 'Free'}.")
    else:
        print(f"No account found for {email}.")
        sys.exit(1)
