package run.treadmill.watch

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SenderTest {
    @Test fun 코드는_숫자_6자리() {
        assertTrue(Sender.isValidCode("948211"))
        assertFalse(Sender.isValidCode("94821"))
        assertFalse(Sender.isValidCode("94821a"))
    }

    @Test fun 게임이_듣는_채널_주소() {
        assertEquals(
            "https://abc.supabase.co/realtime/v1/api/broadcast/watch-hr-948211/events/hr",
            Sender.broadcastUrl("https://abc.supabase.co/", "948211"),
        )
    }

    @Test fun 보내는_내용은_bpm() {
        assertEquals("""{"bpm":142}""", Sender.payload(142))
    }

    @Test fun 이상한_심박은_안_보냄() {
        assertFalse(Sender.isValidBpm(null))
        assertFalse(Sender.isValidBpm(0.0))
        assertFalse(Sender.isValidBpm(300.0))
        assertTrue(Sender.isValidBpm(142.0))
    }
}
