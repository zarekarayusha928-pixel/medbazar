export type NotificationEvent =
  | 'ORDER_PLACED'
  | 'PAYMENT_CONFIRMED'
  | 'PRESCRIPTION_SUBMITTED'
  | 'PRESCRIPTION_APPROVED'
  | 'PRESCRIPTION_REJECTED'
  | 'ORDER_ACCEPTED'
  | 'ORDER_PACKED'
  | 'ORDER_DISPATCHED'
  | 'DELIVERY_COMPLETED'
  | 'ORDER_CANCELLED'
  | 'REFUND_ISSUED'
  | 'ACCOUNT_ALERT';

export type NotificationChannel = 'IN_APP' | 'EMAIL' | 'SMS' | 'WHATSAPP';
export type NotificationLanguage = 'en' | 'hi' | 'mr';

export interface TemplateContent {
  title: string;
  sms: string;
  whatsapp: string;
  emailSubject: string;
  emailBody: string;
}

export type EventTemplates = Record<NotificationLanguage, TemplateContent>;

export const NOTIFICATION_TEMPLATES: Record<NotificationEvent, EventTemplates> = {
  ORDER_PLACED: {
    en: {
      title: 'Order Placed: {orderId}',
      sms: 'MedBazar: Order {orderId} of Rs.{amount} placed successfully with {pharmacyName}. Track: {trackingUrl}',
      whatsapp: '✅ *Order Confirmed — Med Bazar*\n\nHello *{customerName}*,\nYour order *{orderId}* for *Rs.{amount}* has been successfully placed with *{pharmacyName}*.\n\nLive Track: {trackingUrl}\nNeed assistance? Reply to this chat.',
      emailSubject: 'Order Placed Successfully — #{orderId} | Med Bazar',
      emailBody: 'Dear {customerName},\n\nThank you for choosing Med Bazar. Your order #{orderId} for Rs.{amount} has been received and routed to {pharmacyName}.\n\nYou can track live order status here: {trackingUrl}\n\nWarm regards,\nMed Bazar Healthcare Team',
    },
    hi: {
      title: 'ऑर्डर दर्ज हुआ: {orderId}',
      sms: 'मेड़ बाज़ार: ऑर्डर {orderId} (रु.{amount}) {pharmacyName} के साथ सफलतापूर्वक दर्ज हुआ। ट्रैक करें: {trackingUrl}',
      whatsapp: '✅ *ऑर्डर की पुष्टि — मेड़ बाज़ार*\n\nनमस्ते *{customerName}*,\nआपका ऑर्डर *{orderId}* (राशि: *रु.{amount}*) *{pharmacyName}* के साथ सफलतापूर्वक दर्ज कर लिया गया है।\n\nलाइव ट्रैकिंग: {trackingUrl}\nकिसी भी सहायता के लिए हमें संपर्क करें।',
      emailSubject: 'ऑर्डर सफलतापूर्वक दर्ज — #{orderId} | मेड़ बाज़ार',
      emailBody: 'प्रिय {customerName},\n\nमेड़ बाज़ार पर ऑर्डर करने के लिए धन्यवाद। आपका ऑर्डर #{orderId} (राशि: रु.{amount}) प्राप्त हो गया है और {pharmacyName} को भेज दिया गया है।\n\nऑर्डर ट्रैक करें: {trackingUrl}\n\nसादर,\nमेड़ बाज़ार हेल्थकेयर टीम',
    },
    mr: {
      title: 'ऑर्डर नोंदवली गेली: {orderId}',
      sms: 'मेड़ बाजार: ऑर्डर {orderId} (रु.{amount}) {pharmacyName} कडे यशस्वीरीत्या नोंदवली गेली. ट्रॅक करा: {trackingUrl}',
      whatsapp: '✅ *ऑर्डर पुष्टीकरण — मेड़ बाजार*\n\nनमस्कार *{customerName}*,\nआपली ऑर्डर *{orderId}* (रक्कम: *रु.{amount}*) *{pharmacyName}* कडे यशस्वीरीत्या नोंदवली गेली आहे.\n\nथेट ट्रॅकिंग: {trackingUrl}\nकाही मदत हवी असल्यास येथे संपर्क करा.',
      emailSubject: 'ऑर्डर यशस्वीरीत्या नोंदवली — #{orderId} | मेड़ बाजार',
      emailBody: 'प्रिय {customerName},\n\nमेड़ बाजारची निवड केल्याबद्दल धन्यवाद. आपली ऑर्डर #{orderId} (रक्कम: रु.{amount}) प्राप्त झाली असून {pharmacyName} कडे पाठवण्यात आली आहे.\n\nऑर्डर ट्रॅक करा: {trackingUrl}\n\nआपला नम्र,\nमेड़ बाजार हेल्थकेअर टीम',
    },
  },

  PAYMENT_CONFIRMED: {
    en: {
      title: 'Payment Confirmed: {orderId}',
      sms: 'MedBazar: Payment of Rs.{amount} received for order {orderId} via {paymentMethod}. Receipt: {trackingUrl}',
      whatsapp: '💳 *Payment Received — Med Bazar*\n\nDear *{customerName}*,\nWe have received payment of *Rs.{amount}* for order *{orderId}* via *{paymentMethod}*.\n\nView Receipt: {trackingUrl}',
      emailSubject: 'Payment Receipt for Order #{orderId} | Med Bazar',
      emailBody: 'Dear {customerName},\n\nPayment of Rs.{amount} for your order #{orderId} was successfully processed via {paymentMethod}.\n\nView details: {trackingUrl}\n\nMed Bazar Accounts',
    },
    hi: {
      title: 'भुगतान सफल: {orderId}',
      sms: 'मेड़ बाज़ार: ऑर्डर {orderId} के लिए रु.{amount} का भुगतान ({paymentMethod}) प्राप्त हुआ। रसीद: {trackingUrl}',
      whatsapp: '💳 *भुगतान पुष्टि — मेड़ बाज़ार*\n\nनमस्ते *{customerName}*,\nआपके ऑर्डर *{orderId}* हेतु *रु.{amount}* का भुगतान (*{paymentMethod}*) प्राप्त हो गया है।\n\nरसीद देखें: {trackingUrl}',
      emailSubject: 'ऑर्डर #{orderId} हेतु भुगतान रसीद | मेड़ बाज़ार',
      emailBody: 'प्रिय {customerName},\n\nआपके ऑर्डर #{orderId} का रु.{amount} का भुगतान {paymentMethod} द्वारा सफलतापूर्वक प्राप्त हुआ।\n\nविवरण: {trackingUrl}\n\nमेड़ बाज़ार टीम',
    },
    mr: {
      title: 'पेमेंट यशस्वी: {orderId}',
      sms: 'मेड़ बाजार: ऑर्डर {orderId} साठी रु.{amount} चे पेमेंट ({paymentMethod}) प्राप्त झाले. पावती: {trackingUrl}',
      whatsapp: '💳 *पेमेंट पावती — मेड़ बाजार*\n\nनमस्कार *{customerName}*,\nआपल्या ऑर्डर *{orderId}* साठी *रु.{amount}* चे पेमेंट (*{paymentMethod}*) यशस्वीरीत्या जमा झाले आहे.\n\nपावती पहा: {trackingUrl}',
      emailSubject: 'ऑर्डर #{orderId} चे पेमेंट पावती | मेड़ बाजार',
      emailBody: 'प्रिय {customerName},\n\nआपल्या ऑर्डर #{orderId} साठीचे रु.{amount} पेमेंट यशस्वीरीत्या जमा झाले.\n\nसविस्तर माहिती: {trackingUrl}\n\nमेड़ बाजार टीम',
    },
  },

  PRESCRIPTION_SUBMITTED: {
    en: {
      title: 'Prescription Submitted: {orderId}',
      sms: 'MedBazar: Prescription for order {orderId} uploaded and sent to licensed pharmacist for review.',
      whatsapp: '📄 *Prescription Under Review — Med Bazar*\n\nHello *{customerName}*,\nYour prescription for order *{orderId}* has been submitted to a registered pharmacist at *{pharmacyName}*. We will update you shortly.',
      emailSubject: 'Prescription Under Pharmacist Review — #{orderId}',
      emailBody: 'Dear {customerName},\n\nYour uploaded prescription for order #{orderId} is being verified by a registered pharmacist at {pharmacyName} according to Schedule H guidelines.\n\nTrack status: {trackingUrl}',
    },
    hi: {
      title: 'प्रिस्क्रिप्शन जमा हुआ: {orderId}',
      sms: 'मेड़ बाज़ार: ऑर्डर {orderId} का प्रिस्क्रिप्शन फार्मासिस्ट सत्यापन के लिए भेजा गया है।',
      whatsapp: '📄 *प्रिस्क्रिप्शन सत्यापन — मेड़ बाज़ार*\n\nनमस्ते *{customerName}*,\nआपके ऑर्डर *{orderId}* का प्रिस्क्रिप्शन *{pharmacyName}* के फार्मासिस्ट के पास सत्यापन हेतु पहुंच गया है।',
      emailSubject: 'प्रिस्क्रिप्शन सत्यापन प्रक्रिया — #{orderId}',
      emailBody: 'प्रिय {customerName},\n\nऑर्डर #{orderId} हेतु आपका प्रिस्क्रिप्शन फार्मासिस्ट द्वारा जांचा जा रहा है।\n\nस्थिति देखें: {trackingUrl}',
    },
    mr: {
      title: 'प्रिस्क्रिप्शन तपासणीसाठी पाठवले: {orderId}',
      sms: 'मेड़ बाजार: ऑर्डर {orderId} चे प्रिस्क्रिप्शन फार्मासिस्ट तपासणीसाठी पाठवले आहे.',
      whatsapp: '📄 *प्रिस्क्रिप्शन तपासणी — मेड़ बाजार*\n\nनमस्कार *{customerName}*,\nआपल्या ऑर्डर *{orderId}* चे प्रिस्क्रिप्शन *{pharmacyName}* च्या अधिकृत फार्मासिस्टकडे तपासणीसाठी गेले आहे.',
      emailSubject: 'प्रिस्क्रिप्शन तपासणी सुरू — #{orderId}',
      emailBody: 'प्रिय {customerName},\n\nआपल्या ऑर्डर #{orderId} चे प्रिस्क्रिप्शन फार्मासिस्ट तपासत आहेत.\n\nमाहिती पहा: {trackingUrl}',
    },
  },

  PRESCRIPTION_APPROVED: {
    en: {
      title: 'Prescription Approved: {orderId}',
      sms: 'MedBazar: Prescription for order {orderId} approved by registered pharmacist at {pharmacyName}. Processing now.',
      whatsapp: '✅ *Prescription Approved — Med Bazar*\n\nGood news *{customerName}*!\nYour prescription for order *{orderId}* has been verified & approved by our registered pharmacist. Dispensing is in progress.',
      emailSubject: 'Prescription Approved for Order #{orderId}',
      emailBody: 'Dear {customerName},\n\nYour prescription for order #{orderId} has been successfully verified and approved by the pharmacist at {pharmacyName}.\n\nYour order has advanced to fulfillment: {trackingUrl}',
    },
    hi: {
      title: 'प्रिस्क्रिप्शन स्वीकृत: {orderId}',
      sms: 'मेड़ बाज़ार: ऑर्डर {orderId} का प्रिस्क्रिप्शन {pharmacyName} के फार्मासिस्ट द्वारा स्वीकृत हुआ।',
      whatsapp: '✅ *प्रिस्क्रिप्शन स्वीकृत — मेड़ बाज़ार*\n\nबधाई हो *{customerName}*!\nआपके ऑर्डर *{orderId}* का प्रिस्क्रिप्शन फार्मासिस्ट द्वारा स्वीकृत कर लिया गया है। दवा तैयार की जा रही है।',
      emailSubject: 'प्रिस्क्रिप्शन स्वीकृत हुआ — ऑर्डर #{orderId}',
      emailBody: 'प्रिय {customerName},\n\nआपके ऑर्डर #{orderId} का प्रिस्क्रिप्शन {pharmacyName} के फार्मासिस्ट द्वारा स्वीकृत कर लिया गया है।\n\nट्रैक करें: {trackingUrl}',
    },
    mr: {
      title: 'प्रिस्क्रिप्शन मंजूर: {orderId}',
      sms: 'मेड़ बाजार: ऑर्डर {orderId} चे प्रिस्क्रिप्शन {pharmacyName} च्या फार्मासिस्टने मंजूर केले आहे.',
      whatsapp: '✅ *प्रिस्क्रिप्शन मंजूर — मेड़ बाजार*\n\nआनंदाची बातमी *{customerName}*!\nआपल्या ऑर्डर *{orderId}* चे प्रिस्क्रिप्शन फार्मासिस्टने मंजूर केले असून औषधे तयार केली जात आहेत.',
      emailSubject: 'प्रिस्क्रिप्शन मंजूर झाले — ऑर्डर #{orderId}',
      emailBody: 'प्रिय {customerName},\n\nआपल्या ऑर्डर #{orderId} चे प्रिस्क्रिप्शन {pharmacyName} च्या फार्मासिस्टने मंजूर केले आहे.\n\nट्रॅक करा: {trackingUrl}',
    },
  },

  PRESCRIPTION_REJECTED: {
    en: {
      title: 'Prescription Verification Issue: {orderId}',
      sms: 'MedBazar: Prescription for order {orderId} could not be approved. Reason: {rejectionReason}. Please re-upload: {trackingUrl}',
      whatsapp: '⚠️ *Prescription Not Approved — Med Bazar*\n\nHello *{customerName}*,\nOur pharmacist could not approve the prescription for order *{orderId}*.\n\n*Reason:* {rejectionReason}\n\nPlease upload a valid prescription here: {trackingUrl}',
      emailSubject: 'Action Required: Prescription Issue for Order #{orderId}',
      emailBody: 'Dear {customerName},\n\nThe pharmacist at {pharmacyName} was unable to approve the prescription for order #{orderId}.\n\nReason: {rejectionReason}\n\nPlease click here to upload a clearer copy or valid prescription: {trackingUrl}',
    },
    hi: {
      title: 'प्रिस्क्रिप्शन अस्वीकृत: {orderId}',
      sms: 'मेड़ बाज़ार: ऑर्डर {orderId} का प्रिस्क्रिप्शन स्वीकृत नहीं हुआ। कारण: {rejectionReason}। पुनः अपलोड करें: {trackingUrl}',
      whatsapp: '⚠️ *प्रिस्क्रिप्शन अस्वीकृत — मेड़ बाज़ार*\n\nनमस्ते *{customerName}*,\nऑर्डर *{orderId}* का प्रिस्क्रिप्शन स्वीकृत नहीं हो सका।\n\n*कारण:* {rejectionReason}\n\nकृपया मान्य प्रिस्क्रिप्शन अपलोड करें: {trackingUrl}',
      emailSubject: 'आवश्यक सूचना: ऑर्डर #{orderId} का प्रिस्क्रिप्शन अस्वीकृत',
      emailBody: 'प्रिय {customerName},\n\nऑर्डर #{orderId} का प्रिस्क्रिप्शन फार्मासिस्ट द्वारा अस्वीकृत कर दिया गया है।\n\nकारण: {rejectionReason}\n\nकृपया पुनः अपलोड करें: {trackingUrl}',
    },
    mr: {
      title: 'प्रिस्क्रिप्शन नामंजूर: {orderId}',
      sms: 'मेड़ बाजार: ऑर्डर {orderId} चे प्रिस्क्रिप्शन मंजूर झाले नाही. कारण: {rejectionReason}. पुन्हा अपलोड करा: {trackingUrl}',
      whatsapp: '⚠️ *प्रिस्क्रिप्शन नामंजूर — मेड़ बाजार*\n\nनमस्कार *{customerName}*,\nआपल्या ऑर्डर *{orderId}* चे प्रिस्क्रिप्शन मंजूर होऊ शकले नाही.\n\n*कारण:* {rejectionReason}\n\nकृपया वैध प्रिस्क्रिप्शन अपलोड करा: {trackingUrl}',
      emailSubject: 'महत्त्वाची सूचना: ऑर्डर #{orderId} चे प्रिस्क्रिप्शन नामंजूर',
      emailBody: 'प्रिय {customerName},\n\nआपल्या ऑर्डर #{orderId} चे प्रिस्क्रिप्शन नामंजूर झाले आहे.\n\nकारण: {rejectionReason}\n\nपुन्हा अपलोड करण्यासाठी लिंक: {trackingUrl}',
    },
  },

  ORDER_ACCEPTED: {
    en: {
      title: 'Order Accepted: {orderId}',
      sms: 'MedBazar: {pharmacyName} accepted order {orderId}. Your medications are being prepared.',
      whatsapp: '🏪 *Order Accepted by Pharmacy — Med Bazar*\n\nHello *{customerName}*,\n*{pharmacyName}* has accepted order *{orderId}* and is preparing your medicines.',
      emailSubject: 'Order #{orderId} Accepted by {pharmacyName}',
      emailBody: 'Dear {customerName},\n\n{pharmacyName} has accepted your order #{orderId}. Dispensing and quality checks are underway.\n\nTrack: {trackingUrl}',
    },
    hi: {
      title: 'ऑर्डर स्वीकार हुआ: {orderId}',
      sms: 'मेड़ बाज़ार: {pharmacyName} ने ऑर्डर {orderId} स्वीकार कर लिया है। दवाएं तैयार हो रही हैं।',
      whatsapp: '🏪 *मेडिकल स्टोर द्वारा ऑर्डर स्वीकार — मेड़ बाज़ार*\n\nनमस्ते *{customerName}*,\n*{pharmacyName}* ने ऑर्डर *{orderId}* स्वीकार कर लिया है और तैयारी शुरू कर दी है।',
      emailSubject: 'ऑर्डर #{orderId} स्वीकार किया गया',
      emailBody: 'प्रिय {customerName},\n\n{pharmacyName} ने आपका ऑर्डर #{orderId} स्वीकार कर लिया है।\n\nट्रैक करें: {trackingUrl}',
    },
    mr: {
      title: 'ऑर्डर स्वीकारली: {orderId}',
      sms: 'मेड़ बाजार: {pharmacyName} ने ऑर्डर {orderId} स्वीकारली असून औषधे तयार होत आहेत.',
      whatsapp: '🏪 *फार्मसीकडून ऑर्डर स्वीकारली — मेड़ बाजार*\n\nनमस्कार *{customerName}*,\n*{pharmacyName}* ने आपली ऑर्डर *{orderId}* स्वीकारली असून औषधे गोळा केली जात आहेत.',
      emailSubject: 'ऑर्डर #{orderId} फार्मसीकडून स्वीकारली गेली',
      emailBody: 'प्रिय {customerName},\n\n{pharmacyName} ने आपली ऑर्डर #{orderId} स्वीकारली आहे.\n\nट्रॅक करा: {trackingUrl}',
    },
  },

  ORDER_PACKED: {
    en: {
      title: 'Order Packed & Ready: {orderId}',
      sms: 'MedBazar: Order {orderId} is safely packed and sealed at {pharmacyName}. Waiting for dispatch.',
      whatsapp: '📦 *Order Packed & Sealed — Med Bazar*\n\nDear *{customerName}*,\nYour order *{orderId}* is packed in secure tamper-evident packaging at *{pharmacyName}*. Courier assignment in progress.',
      emailSubject: 'Order #{orderId} is Packed and Ready for Dispatch',
      emailBody: 'Dear {customerName},\n\nYour order #{orderId} has been packed in secure packaging at {pharmacyName}.\n\nTrack dispatch: {trackingUrl}',
    },
    hi: {
      title: 'ऑर्डर पैक हो गया: {orderId}',
      sms: 'मेड़ बाज़ार: ऑर्डर {orderId} {pharmacyName} पर सुरक्षित रूप से पैक हो गया है।',
      whatsapp: '📦 *ऑर्डर सुरक्षित पैक हुआ — मेड़ बाज़ार*\n\nनमस्ते *{customerName}*,\nआपका ऑर्डर *{orderId}* सुरक्षित सील पैक कर दिया गया है। जल्द डिस्पैच होगा।',
      emailSubject: 'ऑर्डर #{orderId} पैक हो गया है',
      emailBody: 'प्रिय {customerName},\n\nआपका ऑर्डर #{orderId} {pharmacyName} द्वारा पैक कर दिया गया है।\n\nट्रैक करें: {trackingUrl}',
    },
    mr: {
      title: 'ऑर्डर पॅक झाली: {orderId}',
      sms: 'मेड़ बाजार: ऑर्डर {orderId} {pharmacyName} येथे सुरक्षित पॅक झाली आहे.',
      whatsapp: '📦 *ऑर्डर सुरक्षित पॅक — मेड़ बाजार*\n\nनमस्कार *{customerName}*,\nआपली ऑर्डर *{orderId}* सुरक्षित पॅक झाली असून लवकरच पाठवली जाईल.',
      emailSubject: 'ऑर्डर #{orderId} सुरक्षित पॅक झाली आहे',
      emailBody: 'प्रिय {customerName},\n\nआपली ऑर्डर #{orderId} {pharmacyName} कडून पॅक झाली आहे.\n\nट्रॅक करा: {trackingUrl}',
    },
  },

  ORDER_DISPATCHED: {
    en: {
      title: 'Order Out for Delivery: {orderId}',
      sms: 'MedBazar: Order {orderId} dispatched with rider {riderName} ({riderPhone}). Estimated delivery: {estimatedTime}.',
      whatsapp: '🛵 *Order Dispatched — Out for Delivery*\n\nHello *{customerName}*,\nYour order *{orderId}* is on its way!\n\n*Rider:* {riderName}\n*Phone:* {riderPhone}\n*Live Delivery Tracking:* {trackingUrl}',
      emailSubject: 'Your Med Bazar Order #{orderId} is Out for Delivery',
      emailBody: 'Dear {customerName},\n\nYour order #{orderId} is out for delivery with courier partner {riderName}.\n\nTrack rider live: {trackingUrl}',
    },
    hi: {
      title: 'ऑर्डर डिलीवरी के लिए निकला: {orderId}',
      sms: 'मेड़ बाज़ार: ऑर्डर {orderId} डिलीवरी राइडर {riderName} ({riderPhone}) के साथ निकल चुका है।',
      whatsapp: '🛵 *ऑर्डर निकल चुका है — मेड़ बाज़ार*\n\nनमस्ते *{customerName}*,\nआपका ऑर्डर *{orderId}* डिलीवरी के लिए निकल गया है!\n\n*राइडर:* {riderName}\n*संपर्क:* {riderPhone}\n*लाइव लोकेशन:* {trackingUrl}',
      emailSubject: 'ऑर्डर #{orderId} डिलीवरी हेतु रवाना हुआ',
      emailBody: 'प्रिय {customerName},\n\nआपका ऑर्डर #{orderId} डिलीवरी राइडर {riderName} के साथ रवाना हो गया है।\n\nलाइव ट्रैक करें: {trackingUrl}',
    },
    mr: {
      title: 'ऑर्डर डिलिव्हरीसाठी निघाली: {orderId}',
      sms: 'मेड़ बाजार: ऑर्डर {orderId} रायडर {riderName} ({riderPhone}) सोबत निघाली आहे.',
      whatsapp: '🛵 *ऑर्डर निघाली आहे — मेड़ बाजार*\n\nनमस्कार *{customerName}*,\nआपली ऑर्डर *{orderId}* डिलिव्हरीसाठी निघाली आहे!\n\n*डिलिव्हरी रायडर:* {riderName}\n*फोन:* {riderPhone}\n*थेट ट्रॅकिंग:* {trackingUrl}',
      emailSubject: 'ऑर्डर #{orderId} डिलिव्हरीसाठी निघाली आहे',
      emailBody: 'प्रिय {customerName},\n\nआपली ऑर्डर #{orderId} रायडर {riderName} सोबत निघाली आहे.\n\nथेट ट्रॅक करा: {trackingUrl}',
    },
  },

  DELIVERY_COMPLETED: {
    en: {
      title: 'Delivered: Order {orderId}',
      sms: 'MedBazar: Order {orderId} successfully delivered. Thank you for trusting Med Bazar. Feedback: {trackingUrl}',
      whatsapp: '🎉 *Order Delivered Successfully — Med Bazar*\n\nDear *{customerName}*,\nYour medicines for order *{orderId}* have been safely delivered.\n\nThank you for choosing Med Bazar!\nRate your experience: {trackingUrl}',
      emailSubject: 'Order #{orderId} Delivered Successfully — Med Bazar',
      emailBody: 'Dear {customerName},\n\nYour order #{orderId} has been successfully delivered to your address.\n\nThank you for trusting Med Bazar for your healthcare essentials.\n\nView invoice: {trackingUrl}',
    },
    hi: {
      title: 'डिलीवरी पूर्ण: {orderId}',
      sms: 'मेड़ बाज़ार: ऑर्डर {orderId} सफलतापूर्वक डिलीवर हुआ। मेड़ बाज़ार पर विश्वास के लिए धन्यवाद।',
      whatsapp: '🎉 *डिलीवरी सफल — मेड़ बाज़ार*\n\nनमस्ते *{customerName}*,\nआपका ऑर्डर *{orderId}* सफलतापूर्वक डिलीवर कर दिया गया है।\n\nमेड़ बाज़ार चुनने के लिए धन्यवाद!\nरेटिंग दें: {trackingUrl}',
      emailSubject: 'ऑर्डर #{orderId} सफलतापूर्वक डिलीवर हुआ',
      emailBody: 'प्रिय {customerName},\n\nआपका ऑर्डर #{orderId} सफलतापूर्वक प्राप्त हुआ।\n\nबिल डाउनलोड करें: {trackingUrl}',
    },
    mr: {
      title: 'डिलिव्हरी पूर्ण: {orderId}',
      sms: 'मेड़ बाजार: ऑर्डर {orderId} यशस्वीरीत्या वितरित झाली. मेड़ बाजारवर विश्वास ठेवल्याबद्दल धन्यवाद.',
      whatsapp: '🎉 *ऑर्डर सुरक्षित पोहोचली — मेड़ बाजार*\n\nनमस्कार *{customerName}*,\nआपली ऑर्डर *{orderId}* सुरक्षितरीत्या वितरित झाली आहे.\n\nमेड़ बाजारची निवड केल्याबद्दल मनःपूर्वक धन्यवाद!\nअभिप्राय द्या: {trackingUrl}',
      emailSubject: 'ऑर्डर #{orderId} सुरक्षित वितरित झाली',
      emailBody: 'प्रिय {customerName},\n\nआपली ऑर्डर #{orderId} यशस्वीरीत्या वितरित करण्यात आली आहे.\n\nपावती पहा: {trackingUrl}',
    },
  },

  ORDER_CANCELLED: {
    en: {
      title: 'Order Cancelled: {orderId}',
      sms: 'MedBazar: Order {orderId} has been cancelled. Any pre-paid amount has been queued for refund. Details: {trackingUrl}',
      whatsapp: '❌ *Order Cancelled — Med Bazar*\n\nHello *{customerName}*,\nOrder *{orderId}* has been cancelled.\n*Reason:* {reason}\n\nAny online payment will be refunded within 3-5 business days.\nDetails: {trackingUrl}',
      emailSubject: 'Order Cancellation Notice — #{orderId}',
      emailBody: 'Dear {customerName},\n\nYour order #{orderId} has been cancelled.\n\nReason: {reason}\n\nIf you have already paid online, the refund has been initiated to your original payment method.\n\nDetails: {trackingUrl}',
    },
    hi: {
      title: 'ऑर्डर रद्द: {orderId}',
      sms: 'मेड़ बाज़ार: ऑर्डर {orderId} रद्द कर दिया गया है। ऑनलाइन भुगतान रिफंड प्रक्रिया में है।',
      whatsapp: '❌ *ऑर्डर रद्द सूचना — मेड़ बाज़ार*\n\nनमस्ते *{customerName}*,\nऑर्डर *{orderId}* रद्द हो गया है।\n*कारण:* {reason}\n\nऑनलाइन भुगतान की राशि 3-5 दिनों में वापस खाते में आ जाएगी।\nविवरण: {trackingUrl}',
      emailSubject: 'ऑर्डर #{orderId} रद्द होने की सूचना',
      emailBody: 'प्रिय {customerName},\n\nआपका ऑर्डर #{orderId} रद्द कर दिया गया है।\n\nकारण: {reason}\n\nरिफंड विवरण देखें: {trackingUrl}',
    },
    mr: {
      title: 'ऑर्डर रद्द झाली: {orderId}',
      sms: 'मेड़ बाजार: ऑर्डर {orderId} रद्द करण्यात आली आहे. भरलेली रक्कम परत केली जाईल.',
      whatsapp: '❌ *ऑर्डर रद्द सूचना — मेड़ बाजार*\n\nनमस्कार *{customerName}*,\nआपली ऑर्डर *{orderId}* रद्द करण्यात आली आहे.\n*कारण:* {reason}\n\nऑनलाइन भरलेली रक्कम ३-५ दिवसांत परत जमा होईल.\nसविस्तर: {trackingUrl}',
      emailSubject: 'ऑर्डर #{orderId} रद्द झाल्याची सूचना',
      emailBody: 'प्रिय {customerName},\n\nआपली ऑर्डर #{orderId} रद्द करण्यात आली आहे.\n\nकारण: {reason}\n\nमाहिती पहा: {trackingUrl}',
    },
  },

  REFUND_ISSUED: {
    en: {
      title: 'Refund Processed: {orderId}',
      sms: 'MedBazar: Refund of Rs.{amount} for order {orderId} has been initiated to {paymentMethod}. ARN: {arn}',
      whatsapp: '💰 *Refund Initiated — Med Bazar*\n\nDear *{customerName}*,\nRefund of *Rs.{amount}* for order *{orderId}* has been processed to your *{paymentMethod}* account.\n\nReference: {arn}\nIt will reflect in your account within 3-5 business days.',
      emailSubject: 'Refund Confirmation — Order #{orderId} | Med Bazar',
      emailBody: 'Dear {customerName},\n\nA refund of Rs.{amount} for order #{orderId} has been successfully processed to your {paymentMethod}.\n\nReference / ARN: {arn}\n\nMed Bazar Finance',
    },
    hi: {
      title: 'रिफंड जारी: {orderId}',
      sms: 'मेड़ बाज़ार: ऑर्डर {orderId} का रु.{amount} का रिफंड {paymentMethod} पर भेज दिया गया है।',
      whatsapp: '💰 *रिफंड सफल — मेड़ बाज़ार*\n\nनमस्ते *{customerName}*,\nआपके ऑर्डर *{orderId}* के लिए *रु.{amount}* का रिफंड (*{paymentMethod}*) खाते में भेज दिया गया है।\n\nसंदर्भ संख्या: {arn}',
      emailSubject: 'रिफंड सूचना — ऑर्डर #{orderId}',
      emailBody: 'प्रिय {customerName},\n\nऑर्डर #{orderId} हेतु रु.{amount} का रिफंड जारी कर दिया गया है।\n\nसंदर्भ संख्या: {arn}\n\nमेड़ बाज़ार',
    },
    mr: {
      title: 'रिफंड जमा झाला: {orderId}',
      sms: 'मेड़ बाजार: ऑर्डर {orderId} चा रु.{amount} परतावा {paymentMethod} वर पाठवला आहे.',
      whatsapp: '💰 *परतावा पाठवला — मेड़ बाजार*\n\nनमस्कार *{customerName}*,\nआपल्या ऑर्डर *{orderId}* साठी *रु.{amount}* चा परतावा (*{paymentMethod}*) पाठवला गेला आहे.\n\nसंदर्भ क्र.: {arn}',
      emailSubject: 'परतावा पावती — ऑर्डर #{orderId}',
      emailBody: 'प्रिय {customerName},\n\nऑर्डर #{orderId} चा रु.{amount} चा परतावा आपल्या मूळ खात्यावर पाठवला आहे.\n\nसंदर्भ: {arn}\n\nमेड़ बाजार',
    },
  },

  ACCOUNT_ALERT: {
    en: {
      title: 'Account Alert: {alertType}',
      sms: 'MedBazar Security Alert: {alertMessage}. If this was not you, please secure your account immediately.',
      whatsapp: '🔒 *Security Alert — Med Bazar*\n\nHello *{customerName}*,\n*{alertMessage}*\n\nIf you did not perform this action, please reset your password immediately: {trackingUrl}',
      emailSubject: 'Important Security Notification — Med Bazar Account',
      emailBody: 'Dear {customerName},\n\n{alertMessage}\n\nIf you did not authorize this change, please click here to secure your account immediately: {trackingUrl}\n\nMed Bazar Security Operations',
    },
    hi: {
      title: 'खाता सुरक्षा सूचना: {alertType}',
      sms: 'मेड़ बाज़ार सुरक्षा सूचना: {alertMessage}। यदि यह आपने नहीं किया, तो तुरंत पासवर्ड बदलें।',
      whatsapp: '🔒 *सुरक्षा सूचना — मेड़ बाज़ार*\n\nनमस्ते *{customerName}*,\n*{alertMessage}*\n\nयदि यह आपने नहीं किया है, तो कृपया तुरंत अपना पासवर्ड रीसेट करें: {trackingUrl}',
      emailSubject: 'महत्वपूर्ण सुरक्षा सूचना — मेड़ बाज़ार खाता',
      emailBody: 'प्रिय {customerName},\n\n{alertMessage}\n\nयदि आपने यह नहीं किया, तो तुरंत सुरक्षित करें: {trackingUrl}\n\nमेड़ बाज़ार सुरक्षा टीम',
    },
    mr: {
      title: 'खाते सुरक्षा सूचना: {alertType}',
      sms: 'मेड़ बाजार सुरक्षा सूचना: {alertMessage}. आपण हे केले नसल्यास त्वरित खाते सुरक्षित करा.',
      whatsapp: '🔒 *सुरक्षा सूचना — मेड़ बाजार*\n\nनमस्कार *{customerName}*,\n*{alertMessage}*\n\nहे आपण केले नसल्यास त्वरित पासवर्ड बदला: {trackingUrl}',
      emailSubject: 'महत्त्वाची सुरक्षा सूचना — मेड़ बाजार खाते',
      emailBody: 'प्रिय {customerName},\n\n{alertMessage}\n\nआपण हे केले नसल्यास त्वरित सुरक्षित करा: {trackingUrl}\n\nमेड़ बाजार सुरक्षा टीम',
    },
  },
};

/**
 * Replace placeholders like {orderId}, {amount}, {customerName} with actual values
 */
export function renderTemplate(
  text: string,
  params: Record<string, string | number | undefined | null>
): string {
  if (!text) return '';
  return text.replace(/\{(\w+)\}/g, (_match, key) => {
    const val = params[key];
    if (val === undefined || val === null) {
      return '';
    }
    return String(val);
  });
}
