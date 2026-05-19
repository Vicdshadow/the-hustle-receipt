# Stage 2: The ELI7 Read-Through

## How Payment is Initiated
Imagine you want to buy a cool toy from a store, but you have to fill out a special piece of paper first so the cashier knows exactly what you're buying. 

In our code (`src/app/api/tips/initialize/route.ts`), when a user clicks "Send Tip", our server writes that special piece of paper.
1. First, we create a secret code just for this payment called a `tx_ref` (Transaction Reference). It looks like this: `tip-johndoe-123456-789`. It's like a unique ticket number.
2. We save a note in our own digital notebook (our database) saying: "Someone wants to give John 1000 Naira, but we haven't gotten the money yet. So its status is 'pending'."
3. Then, we take that ticket number and tell the giant bank (Flutterwave): "Hey, we are sending someone to you. Here is their ticket number, please ask them for 1000 Naira."
4. Flutterwave says "Okay!" and gives us a special web link. We send the user to that link so they can type their credit card numbers on Flutterwave's safe website, not ours.

## Where the User Gets Redirected and Why
When we talked to Flutterwave, we gave them a `redirect_url` which looks like this: `/tip/johndoe/success`.

Why do we do this? Because once the user gives their money to Flutterwave, they are stuck on Flutterwave's website. They need a ride back home to our app! 

When Flutterwave is done taking the money, they use that `redirect_url` like a teleport portal to send the user back to our success page. They also attach some extra notes to the teleport portal, like: `?status=successful&tx_ref=tip-johndoe-123456-789&transaction_id=9876543`.

## How the Server Verifies the Transaction
When the user teleports back to our success page, they hand us the note from Flutterwave. But here is the catch: we *never* trust notes handed to us by users! What if they wrote it themselves?

So, our app's success page (`src/app/tip/[creator-slug]/success/page.tsx`) immediately sends a secret message to our own server (`src/app/api/tips/verify/route.ts`) saying: "Hey, the user claims they paid. Their transaction ID is 9876543."

Our server then does the most important job:
1. It picks up a secret red telephone that only connects to Flutterwave (our API keys).
2. It says: "Hey Flutterwave, did transaction 9876543 really happen? And was it successful?"
3. Flutterwave looks in their giant vault and replies: "Yes, it was successful, it was for 1000 Naira, and the ticket number was tip-johndoe-123456-789."
4. Our server checks our own digital notebook: "Did we really ask for 1000 Naira for that ticket number?"
5. If everything matches perfectly, we finally cross out the word "pending" in our notebook and write "successful". Now the creator officially has the money on their dashboard!

## Why Client-Side Success Messages Must Never Be Trusted Alone
Imagine you gave your friend a permission slip to go to the principal's office, and they came back with a piece of paper that says "I am allowed to eat ice cream all day" signed in crayon. Would you trust it? No!

In computer land, the "Client-Side" is the user's web browser. Bad guys are very smart and can change the website's code on their own computer. If our app just looked at the URL `?status=successful` and said "Yay, you paid!", a bad guy could just type that URL into their browser without ever giving us a single dollar! They would trick our dashboard into showing fake money.

That is why we always use the secret red telephone (Server-Side Verification) to ask the bank directly. The bad guy can lie to our website, but they can't break into the bank's secret phone line.
