import type { PracticeScenario } from './types.ts';

export interface QuickSample {
  id: string;
  label: string;
  mode: 'message' | 'url';
  text?: string;
  url?: string;
  phoneOrUpi?: string;
}

export const QUICK_SAMPLES: QuickSample[] = [
  {
    id: 'sample-digital-arrest',
    label: 'Digital Arrest Call',
    mode: 'message',
    text: 'This is Inspector Vikram from Mumbai Crime Branch CBI. A FedEx parcel with your Aadhaar has illegal MDMA drugs. You are under Digital Arrest. Stay on this Skype video call, do not disconnect, and do not tell anyone in your family or an arrest warrant will be executed in 2 hours. Transfer ₹1,50,000 to the RBI verification account for clearance.',
    phoneOrUpi: '+855 9281 4410',
  },
  {
    id: 'sample-kyc-sms',
    label: 'Fake Bank KYC SMS',
    mode: 'message',
    text: 'Dear Customer, your HDFC Bank NetBanking & PAN KYC has expired today. Your account will be blocked within 2 hours. Click immediately to update: http://hdfc-kyc-update-alert.top/verify',
    url: 'http://hdfc-kyc-update-alert.top/verify',
  },
  {
    id: 'sample-cloned-voice',
    label: 'Cloned Relative Voice',
    mode: 'message',
    text: 'Beta please listen fast, my phone fell and broke so I am calling from a friend number. I met with a minor car accident near the hospital, do not tell Mom or call my old number right now. Please send ₹25,000 urgently to this hospital staff UPI before they admit me.',
    phoneOrUpi: 'hospitalhelp99@okaxis',
  },
  {
    id: 'sample-legit-bank',
    label: 'Legitimate Bank Alert',
    mode: 'message',
    text: 'INR 1,240.00 spent on your SBI Card ending 4812 at BigBasket on 04-Dec-26. If not done by you, call 1800 11 2211 or visit https://www.sbi.co.in. Never share your OTP or PIN with anyone.',
    url: 'https://www.sbi.co.in',
  },
];

export const PRACTICE_SCENARIOS: PracticeScenario[] = [
  {
    id: 'prac-1',
    title: 'The "TRAI + Mumbai Police" Double Hook',
    channel: 'Phone Call',
    persona: 'Targeted at: Retired parents & working professionals',
    promptContent:
      'Automated voice: "Your mobile number will be disconnected in 2 hours by TRAI due to illegal complaints. Press 9 to speak to an officer." When you press 9, "Inspector Sharma" comes on WhatsApp video in uniform and says: "Stay on camera, tell nobody at home, you are under Digital Arrest."',
    isScam: true,
    category: 'Digital Arrest',
    stageFocus: 'both',
    correctReason: 'TRAI never disconnects numbers via automated Press-9 calls, and Digital Arrest does not exist in Indian law.',
    options: [
      { id: 'a', label: 'Scam — Real police & TRAI never run video-call "Digital Arrests" or demand secrecy', isCorrect: true },
      { id: 'b', label: 'Legitimate — Because the caller knew my Aadhaar and wore a police uniform on video', isCorrect: false },
      { id: 'c', label: 'Wait on the video call until they send an official PDF warrant on WhatsApp', isCorrect: false },
    ],
    takeaway: 'Approach = Fake TRAI threat. Hook = Uniformed video call + secrecy + 2-hour panic deadline.',
  },
  {
    id: 'prac-2',
    title: 'Your Son’s Voice on an Unknown Number',
    channel: 'Voice Note',
    persona: 'Targeted at: Parents & grandparents',
    promptContent:
      'A WhatsApp call from an unknown number plays a shaky voice that sounds exactly like your son: "Maa, my phone broke after a bike slip! I’m at a clinic, please don’t call Dad, just UPI ₹18,000 to the doctor’s number fast!"',
    isScam: true,
    category: 'Cloned Relative Voice',
    stageFocus: 'hook',
    correctReason: 'AI voice cloning needs just a few seconds from Instagram/Reels/voicemail. Always verify via their original saved number.',
    options: [
      { id: 'a', label: 'Send ₹5,000 first because the voice sounded 100% like my son', isCorrect: false },
      { id: 'b', label: 'Scam risk — Hang up and call my son on his original saved number (or call another relative) first', isCorrect: true },
      { id: 'c', label: 'Ask them to send a blurred photo of the clinic before paying', isCorrect: false },
    ],
    takeaway: 'Never trust a voice alone when paired with "unknown number + urgent money + don’t call back."',
  },
  {
    id: 'prac-3',
    title: 'Work-From-Home Google Maps Review Job',
    channel: 'WhatsApp',
    persona: 'Targeted at: College students & job seekers',
    promptContent:
      '"Hi! Earn ₹3,000–₹8,000 daily part-time by rating hotels on Google Maps. We paid you ₹150 already! Now join our Telegram VIP Task group and deposit ₹5,000 to unlock ₹7,200 merchant cashback."',
    isScam: true,
    category: 'Job & Investment',
    stageFocus: 'hook',
    correctReason: 'Paying ₹150 early builds trust (The Approach), so victims later deposit ₹5,000–₹2,00,000 in "prepaid tasks" (The Hook).',
    options: [
      { id: 'a', label: 'Keep doing tasks since they already sent ₹150 to my UPI', isCorrect: false },
      { id: 'b', label: 'Scam — Real jobs pay you; they never ask you to deposit money for "VIP prepaid tasks"', isCorrect: true },
      { id: 'c', label: 'Share Aadhaar & PAN to verify you are an adult student', isCorrect: false },
    ],
    takeaway: 'Small initial payouts are bait. Once a job asks you to pay money to unlock earnings, stop immediately.',
  },
  {
    id: 'prac-4',
    title: 'Electricity Bill Disconnection Tonight',
    channel: 'SMS',
    persona: 'Targeted at: Homeowners & seniors',
    promptContent:
      '"Dear consumer, your electricity power will be disconnected tonight at 9:30 PM because your previous month bill was not updated. Immediately call our Electricity Officer 8291XXXXXX and download SupportQuick.apk."',
    isScam: true,
    category: 'Fake Website / APK',
    stageFocus: 'hook',
    correctReason: 'Electricity boards send official consumer-number notices in their app, never random mobile numbers asking to install an APK.',
    options: [
      { id: 'a', label: 'Scam — Never call a random mobile number from an SMS or install .apk files', isCorrect: true },
      { id: 'b', label: 'Install the APK quickly so the power does not go out at 9:30 PM', isCorrect: false },
      { id: 'c', label: 'Pay ₹10 via the link they send to update the bill', isCorrect: false },
    ],
    takeaway: 'Installing a random .apk or AnyDesk hands over full remote control of your SMS and bank OTPs.',
  },
  {
    id: 'prac-5',
    title: 'Real Card Transaction Alert with No Link',
    channel: 'SMS',
    persona: 'Everyday verification check',
    promptContent:
      '"Rs 850.00 debited from A/c XX4921 on 04-12-26 via UPI. Info: UPI/Swiggy. If not done by you, call 1800-258-6161 or check your official bank app."',
    isScam: false,
    category: 'Likely Legitimate',
    stageFocus: 'none',
    correctReason: 'There is no suspicious URL, no threat of arrest, no request for OTP/PIN, and it points you to your own official app.',
    options: [
      { id: 'a', label: 'High-risk phishing scam — block my SIM immediately', isCorrect: false },
      { id: 'b', label: 'Safe informational alert — no link, no OTP ask, and matches normal bank format (still verify inside official app)', isCorrect: true },
      { id: 'c', label: 'Digital Arrest warning', isCorrect: false },
    ],
    takeaway: 'Real bank alerts inform you without panic links, APKs, or requests for OTPs.',
  },
];
