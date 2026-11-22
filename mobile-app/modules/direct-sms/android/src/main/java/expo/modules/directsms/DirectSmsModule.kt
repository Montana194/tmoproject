package expo.modules.directsms

import android.telephony.SmsManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DirectSmsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DirectSms")

    AsyncFunction("sendSms") { phoneNumber: String, message: String ->
      val cleanPhone = phoneNumber.trim()
      if (cleanPhone.isEmpty()) {
        throw IllegalArgumentException("Recipient phone number is empty")
      }
      @Suppress("DEPRECATION")
      val smsManager: SmsManager = SmsManager.getDefault()
      val parts = smsManager.divideMessage(message)
      if (parts != null && parts.size > 1) {
        smsManager.sendMultipartTextMessage(cleanPhone, null, parts, null, null)
      } else {
        smsManager.sendTextMessage(cleanPhone, null, message, null, null)
      }
      true
    }
  }
}
