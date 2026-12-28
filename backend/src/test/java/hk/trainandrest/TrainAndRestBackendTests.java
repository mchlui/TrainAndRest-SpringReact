package hk.trainandrest;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import hk.trainandrest.client.GarminApiClient;
import hk.trainandrest.client.GarminApiClient.GarminRawBundle;
import hk.trainandrest.client.GeminiApiClient;
import hk.trainandrest.client.IntervalsApiClient;
import hk.trainandrest.client.IntervalsApiClient.IntervalsCalendarRangeBundle;
import hk.trainandrest.client.IntervalsApiClient.IntervalsRawBundle;
import hk.trainandrest.model.ApiDtos.DashboardResponse;
import hk.trainandrest.security.ReadOnlyHttpGuard;
import hk.trainandrest.service.TelemetryAnalyzerService;
import hk.trainandrest.service.TrainingCalendarService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.net.URI;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import org.springframework.http.MediaType;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "dashboard.intervals-api-key=",
        "dashboard.garmin-personal-api-key=",
        "dashboard.garmin-connect-personal-key=",
        "dashboard.gemini-api-key=",
        "dashboard.access-token="
})
class TrainAndRestBackendTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private TelemetryAnalyzerService analyzerService;

    @MockitoBean
    private IntervalsApiClient intervalsApiClient;

    @MockitoBean
    private GarminApiClient garminApiClient;

    @MockitoBean
    private GeminiApiClient geminiApiClient;

    @Test
    void formattingHelpersMatchCantoneseConventions() {
        assertEquals("8:10", TelemetryAnalyzerService.fmtPace(2.0429));
        assertEquals("—", TelemetryAnalyzerService.fmtPace(null));
        assertEquals("6小時48分", TelemetryAnalyzerService.fmtDurationHk(24524));
        assertEquals("30分鐘", TelemetryAnalyzerService.fmtDurationHk(1800));
    }

    @Test
    void strictReadOnlyHttpGuardBlocksWrites() {
        assertDoesNotThrow(() -> ReadOnlyHttpGuard.verifyAllowed(
                "GET", URI.create("https://intervals.icu/api/v1/athlete/0")));
        assertDoesNotThrow(() -> ReadOnlyHttpGuard.verifyAllowed(
                "POST", URI.create("https://personal.connectapi.garmin.com" + ReadOnlyHttpGuard.GARMIN_TOKEN_PATH)));

        assertThrows(SecurityException.class, () -> ReadOnlyHttpGuard.verifyAllowed(
                "PUT", URI.create("https://intervals.icu/api/v1/athlete/0/wellness")));
        assertThrows(SecurityException.class, () -> ReadOnlyHttpGuard.verifyAllowed(
                "DELETE", URI.create("https://intervals.icu/api/v1/activity/i123")));
        assertThrows(SecurityException.class, () -> ReadOnlyHttpGuard.verifyAllowed(
                "POST", URI.create("https://intervals.icu/api/v1/athlete/0/activities")));
    }

    @Test
    void analyzerNormalizesDualSourceAndRedactsAnonymousFields() throws Exception {
        JsonNode profile = objectMapper.readTree("{\"name\":\"mchlui\"}");
        JsonNode w1 = objectMapper.readTree(
                "{\"id\":\"2026-12-06\",\"ctl\":40.2,\"atl\":54.0,\"rampRate\":2.9,\"hrv\":55.0,\"restingHR\":50,\"sleepSecs\":24540,\"sleepScore\":63.0,\"steps\":13555,\"floorsClimbed\":21}");
        JsonNode w2 = objectMapper.readTree(
                "{\"id\":\"2026-12-07\",\"ctl\":39.2,\"atl\":46.8,\"rampRate\":0.96,\"hrv\":58.0,\"restingHR\":52,\"sleepSecs\":24524,\"sleepScore\":81.0,\"steps\":2154,\"floorsClimbed\":2}");
        JsonNode act = objectMapper.readTree("""
                {
                  "id": "i218991024",
                  "name": "香港 跑步",
                  "type": "Run",
                  "start_date_local": "2026-12-06T18:28:45",
                  "device_name": "Garmin Forerunner 955",
                  "distance": 7765.22,
                  "moving_time": 3801,
                  "pace": 2.0429,
                  "average_heartrate": 133,
                  "max_heartrate": 147,
                  "icu_training_load": 51,
                  "total_elevation_gain": 289.0,
                  "icu_hr_zones": [137, 145, 153, 162, 166],
                  "icu_hr_zone_times": [2285, 1405, 105, 0, 0],
                  "icu_intervals": [
                    {"distance": 1000.0, "average_speed": 2.03, "gap": 2.2, "average_heartrate": 130, "max_heartrate": 138, "average_cadence": 80.0, "zone": 1}
                  ]
                }
                """);

        JsonNode paceCurves = objectMapper.readTree("""
                {
                  "list": [{
                    "id": "all",
                    "distance": [5000, 10000, 21097.5, 42195],
                    "values": [1320, 2760, 6120, 18634],
                    "activity_id": ["i1", "i2", "i3", "i4"]
                  }],
                  "activities": {
                    "i2": {"id": "i2", "start_date_local": "2026-03-15T07:00:00", "distance": 21300.0, "elapsed_time": 6150},
                    "i3": {"id": "i3", "start_date_local": "2026-01-18T06:30:00", "distance": 21300.0, "elapsed_time": 6150},
                    "i4": {"id": "i4", "start_date_local": "2024-01-21T06:00:00", "distance": 42850.0, "elapsed_time": 18933}
                  }
                }
                """);

        List<JsonNode> historyActs = List.of(
                objectMapper.readTree("{\"id\":\"s1\",\"type\":\"OpenWaterSwim\",\"start_date_local\":\"2025-10-19T07:00:00\",\"distance\":1920.0,\"elapsed_time\":2520}"),
                objectMapper.readTree("{\"id\":\"b1\",\"type\":\"Ride\",\"start_date_local\":\"2025-10-19T07:47:00\",\"distance\":90100.0,\"elapsed_time\":10800}"),
                objectMapper.readTree("{\"id\":\"r1\",\"type\":\"Run\",\"start_date_local\":\"2025-10-19T10:51:00\",\"distance\":21150.0,\"elapsed_time\":7800}")
        );

        IntervalsRawBundle ivBundle = new IntervalsRawBundle(
                true, null, "Asia/Hong_Kong", "2026-12-07", "2026-12-06", "2026-12-05",
                profile, List.of(w1, w2), List.of(act), paceCurves, Map.of(), historyActs
        );

        Map<String, JsonNode> gmPayloads = Map.of(
                "daily_summaries", objectMapper.readTree("""
                        {"data":[{"calendarDate":"2026-12-07","stress":{"avgLevel":15,"restProportion":0.63},"pulseOx":{"avgValue":94,"minValue":85},"bodyBattery":{"maxValue":91,"latestValue":66,"chargedValue":62,"drainedValue":4}}]}
                        """),
                "hrv_today", objectMapper.readTree("""
                        {"hrvSummary":{"calendarDate":"2026-12-07","lastNightAvg":58,"weeklyAvg":57,"lastNight5MinHigh":81,"status":"UNBALANCED","baseline":{"lowUpper":56,"balancedLow":60,"balancedUpper":80}},"hrvReadings":[1,2,3]}
                        """),
                "sleep_today", objectMapper.readTree("""
                        {"calendarDate":"2026-12-07","sleepTimeSeconds":24524,"deepSleepSeconds":4980,"lightSleepSeconds":16260,"remSleepSeconds":3300,"awakeSleepSeconds":60,"awakeCount":0,"sleepScores":{"overall":{"value":81,"qualifierKey":"GOOD"}},"nextSleepNeed":{"actual":510,"baseline":470}}
                        """),
                "vo2_max", objectMapper.readTree("[{\"generic\":{\"vo2MaxValue\":44.0,\"vo2MaxPreciseValue\":43.5}}]"),
                "fitness_age", objectMapper.readTree("{\"chronologicalAge\":43,\"fitnessAge\":40.2}"),
                "activities", objectMapper.readTree("""
                        [{"activityId":1,"startTimeLocal":"2026-12-06 18:28:45","elevationGain":48.0,"elevationLoss":80.0,"avgPower":255.0,"normPower":267.0,"aerobicTrainingEffect":2.7,"anaerobicTrainingEffect":0.0,"waterEstimated":1068.0}]
                        """)
        );
        GarminRawBundle gmBundle = new GarminRawBundle(true, null, "https://personal.connectapi.garmin.com", gmPayloads);

        DashboardResponse normal = analyzerService.buildDashboardPayload(ivBundle, gmBundle, false, false, "browser_local");
        assertEquals("mchlui", normal.meta().athleteName());
        assertEquals(43, normal.vitals().chronologicalAge());
        assertNotNull(normal.vitals().vo2Rank());
        assertEquals("GOOD", normal.vitals().vo2Rank().level());
        assertEquals("位列同年齡同性別前 40%", normal.vitals().vo2Rank().percentileLabel());
        assertNotNull(normal.vitals().runningPbs());
        assertEquals(3, normal.vitals().runningPbs().size());
        assertEquals("46:00", normal.vitals().runningPbs().get(0).timeClock());
        assertEquals("2026-03-15", normal.vitals().runningPbs().get(0).date());
        assertEquals("1:42:30", normal.vitals().runningPbs().get(1).timeClock());
        assertEquals("5:15:33", normal.vitals().runningPbs().get(2).timeClock());
        assertEquals(42.85, normal.vitals().runningPbs().get(2).actualDistanceKm());
        assertNotNull(normal.vitals().triathlonPbs());
        assertEquals(1, normal.vitals().triathlonPbs().size());
        assertEquals("6:01:00", normal.vitals().triathlonPbs().get(0).timeClock());
        assertEquals("09:00", normal.vitals().triathlonPbs().get(0).transitionsClock());
        assertEquals("2025-10-19", normal.vitals().triathlonPbs().get(0).date());
        assertEquals(48.0, normal.activity().elevGainM());
        assertEquals("香港 跑步", normal.activity().name());
        assertTrue(normal.coaching().readinessScore() > 50);
        assertEquals("garmin_model", normal.coaching().readinessSource());

        // When Garmin native Training Readiness payload is present, prefer its exact score & level
        Map<String, JsonNode> gmWithReadiness = new java.util.LinkedHashMap<>(gmPayloads);
        gmWithReadiness.put("training_readiness", objectMapper.readTree("[{\"score\":84,\"level\":\"HIGH\",\"recoveryTime\":12}]"));
        DashboardResponse nativeRes = analyzerService.buildDashboardPayload(
                ivBundle,
                new GarminRawBundle(true, null, "https://personal.connectapi.garmin.com", gmWithReadiness),
                false, false, "browser_local"
        );
        assertEquals(84, nativeRes.coaching().readinessScore());
        assertEquals("HIGH", nativeRes.coaching().readinessLevel());
        assertEquals("garmin_native", nativeRes.coaching().readinessSource());

        // When Garmin multisport_activities has an even faster 70.3 with child legs, prefer it
        Map<String, JsonNode> gmWithTri = new java.util.LinkedHashMap<>(gmWithReadiness);
        gmWithTri.put("multisport_activities", objectMapper.readTree("""
                [{"activityId":999,"activityName":"IRONMAN 70.3","startTimeLocal":"2026-04-25 06:30:00","distance":113400.0,"elapsedDuration":20800.0,"duration":20800.0}]
                """));
        gmWithTri.put("multisport_pb_children", objectMapper.readTree("""
                [
                  {"activityTypeDTO":{"typeKey":"open_water_swimming"},"summaryDTO":{"distance":1900.0,"duration":2400.0}},
                  {"activityTypeDTO":{"typeKey":"transition"},"summaryDTO":{"distance":100.0,"duration":300.0}},
                  {"activityTypeDTO":{"typeKey":"cycling"},"summaryDTO":{"distance":90200.0,"duration":10200.0}},
                  {"activityTypeDTO":{"typeKey":"transition"},"summaryDTO":{"distance":100.0,"duration":200.0}},
                  {"activityTypeDTO":{"typeKey":"running"},"summaryDTO":{"distance":21100.0,"duration":7700.0}}
                ]
                """));
        DashboardResponse garminTriRes = analyzerService.buildDashboardPayload(
                ivBundle,
                new GarminRawBundle(true, null, "https://personal.connectapi.garmin.com", gmWithTri),
                false, false, "browser_local"
        );
        assertEquals("5:46:40", garminTriRes.vitals().triathlonPbs().get(0).timeClock());
        assertEquals("2026-04-25", garminTriRes.vitals().triathlonPbs().get(0).date());
        assertEquals("08:20", garminTriRes.vitals().triathlonPbs().get(0).transitionsClock());
        assertEquals("40:00", garminTriRes.vitals().triathlonPbs().get(0).swim().timeClock());

        DashboardResponse anon = analyzerService.buildDashboardPayload(ivBundle, gmBundle, true, false, "browser_local");
        assertEquals("運動員（匿名分享）", anon.meta().athleteName());
        assertNull(anon.vitals().chronologicalAge());
        assertEquals("戶外有氧訓練", anon.activity().name());
    }

    @Test
    void restfulEndpointsSupportHealthNeedsKeysAndByokHeaders() throws Exception {
        mockMvc.perform(get("/api/v1/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ok"))
                .andExpect(jsonPath("$.read_only").value(true))
                .andExpect(jsonPath("$.byok_supported").value(true));

        // When no server keys and no BYOK headers are provided, returns needs_keys=true
        mockMvc.perform(get("/api/v1/dashboard"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.needs_keys").value(true));

        // When BYOK headers are supplied, invokes clients and serves both aggregated and domain REST endpoints
        IntervalsRawBundle ivMock = new IntervalsRawBundle(
                true, null, "Asia/Hong_Kong", "2026-12-07", "2026-12-06", "2026-12-05",
                objectMapper.readTree("{\"name\":\"RunnerHK\"}"),
                List.of(objectMapper.readTree("{\"id\":\"2026-12-07\",\"ctl\":42.0,\"atl\":38.0,\"hrv\":64.0,\"sleepSecs\":27000,\"sleepScore\":85.0}")),
                List.of()
        );
        when(intervalsApiClient.fetchBundle(eq("test-iv-key"), eq(6))).thenReturn(ivMock);
        when(garminApiClient.fetchBundle(eq("test-gm-key"), anyString(), anyString()))
                .thenReturn(new GarminRawBundle(true, null, "https://personal.connectapi.garmin.com", Map.of()));

        mockMvc.perform(get("/api/v1/dashboard")
                        .header("X-Intervals-Api-Key", "test-iv-key")
                        .header("X-Garmin-Api-Key", "test-gm-key"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.meta.athlete_name").value("RunnerHK"))
                .andExpect(jsonPath("$.meta.key_source").value("browser_local"))
                .andExpect(jsonPath("$.vitals.latest.ctl").value(42.0));

        mockMvc.perform(get("/api/v1/load/trends")
                        .header("X-Intervals-Api-Key", "test-iv-key"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.latest.tsb").value(4.0));

        mockMvc.perform(get("/api/v1/coaching/advice")
                        .header("X-Intervals-Api-Key", "test-iv-key"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.readiness_score").isNumber());
    }

    @Test
    void geminiCoachChatRequiresKeyAndSupportsByokHeader() throws Exception {
        // Without Gemini key, returns 400 with clear Cantonese message
        mockMvc.perform(post("/api/v1/coaching/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"今日適合跑幾耐？\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("BAD_REQUEST"));

        // With BYOK X-Gemini-Api-Key, invokes GeminiApiClient and returns reply
        when(geminiApiClient.generateCoachReply(
                eq("test-gemini-key"), anyString(), anyString(), any(), eq("今日適合跑幾耐？")))
                .thenReturn("你今日 HRV 處於平衡區，建議輕鬆跑 40 分鐘 Z2！");

        mockMvc.perform(post("/api/v1/coaching/chat")
                        .header("Origin", "https://train-or-rest-demo.us-central1.run.app")
                        .header("X-Forwarded-Proto", "https")
                        .header("X-Gemini-Api-Key", "test-gemini-key")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"今日適合跑幾耐？\",\"history\":[]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reply").value("你今日 HRV 處於平衡區，建議輕鬆跑 40 分鐘 Z2！"))
                .andExpect(jsonPath("$.key_source").value("browser_local"));
    }

    @Test
    void trainingCalendarAggregatesSportsByYearMonthAndBuildsIntervalsGrid() throws Exception {
        assertEquals("run", TrainingCalendarService.classifySport("Run", "香港 跑步"));
        assertEquals("trail_run", TrainingCalendarService.classifySport("TrailRun", "新界 越野跑"));
        assertEquals("trail_run", TrainingCalendarService.classifySport("Run", "麥理浩徑 越野跑"));
        assertEquals("swim", TrainingCalendarService.classifySport("OpenWaterSwim", "淺水灣游水"));
        assertEquals("bike", TrainingCalendarService.classifySport("VirtualRide", "Zwift"));
        assertEquals("other", TrainingCalendarService.classifySport("WeightTraining", "Gym"));

        List<JsonNode> historyActs = List.of(
                objectMapper.readTree("{\"id\":\"a1\",\"type\":\"Run\",\"name\":\"香港 跑步\",\"start_date_local\":\"2026-12-21T07:00:00\",\"distance\":7400.0,\"moving_time\":3240,\"icu_training_load\":51,\"total_elevation_gain\":479}"),
                objectMapper.readTree("{\"id\":\"a2\",\"type\":\"Swim\",\"name\":\"泳池游泳\",\"start_date_local\":\"2026-12-23T08:00:00\",\"distance\":1400.0,\"moving_time\":2700,\"icu_training_load\":21}"),
                objectMapper.readTree("{\"id\":\"a3\",\"type\":\"TrailRun\",\"name\":\"新界 越野跑\",\"start_date_local\":\"2026-12-27T14:00:00\",\"distance\":5600.0,\"moving_time\":5400,\"icu_training_load\":34,\"total_elevation_gain\":420}"),
                objectMapper.readTree("{\"id\":\"a4\",\"type\":\"Ride\",\"name\":\"吐露港單車\",\"start_date_local\":\"2026-11-15T06:30:00\",\"distance\":62500.0,\"moving_time\":8100,\"icu_training_load\":95,\"total_elevation_gain\":310}"),
                objectMapper.readTree("{\"id\":\"a5\",\"type\":\"Run\",\"name\":\"2025 馬拉松\",\"start_date_local\":\"2025-02-09T06:00:00\",\"distance\":42195.0,\"moving_time\":15000,\"icu_training_load\":210}")
        );

        List<JsonNode> monthActs = List.of(
                objectMapper.readTree("""
                        {"id":"a1","type":"Run","name":"香港 跑步","start_date_local":"2026-12-21T07:00:00","distance":7400.0,"moving_time":3240,"average_speed":2.2839,"gap":2.6455,"average_heartrate":138,"icu_training_load":51,"calories":520,"total_elevation_gain":479,"icu_rpe":3,"feel":2,"icu_hr_zone_times":[600,2000,600,40,0]}
                        """),
                objectMapper.readTree("""
                        {"id":"a2","type":"Swim","name":"泳池游泳","start_date_local":"2026-12-23T08:00:00","distance":1400.0,"moving_time":2700,"average_heartrate":113,"icu_training_load":21,"calories":310,"icu_rpe":3,"icu_hr_zone_times":[2500,200,0,0,0]}
                        """),
                objectMapper.readTree("""
                        {"id":"a3","type":"TrailRun","name":"新界 越野跑","start_date_local":"2026-12-27T14:00:00","distance":5600.0,"moving_time":5400,"average_speed":1.037,"gap":1.24,"average_heartrate":102,"icu_training_load":34,"calories":610,"total_elevation_gain":420,"icu_rpe":5,"icu_hr_zone_times":[3200,2000,200,0,0]}
                        """)
        );

        List<JsonNode> garminMonthActs = List.of(
                objectMapper.readTree("{\"activityId\":101,\"startTimeLocal\":\"2026-12-21 07:00:05\",\"elevationGain\":94.0,\"calories\":520}")
        );

        List<JsonNode> monthWellness = List.of(
                objectMapper.readTree("{\"id\":\"2026-12-21\",\"sleepSecs\":23160,\"sleepScore\":78,\"weight\":88.0,\"restingHR\":50,\"hrv\":67.0,\"steps\":14775,\"ctl\":39.0,\"atl\":47.0,\"rampRate\":2.0}"),
                objectMapper.readTree("{\"id\":\"2026-12-27\",\"sleepSecs\":25020,\"sleepScore\":77,\"weight\":88.0,\"restingHR\":49,\"hrv\":61.0,\"steps\":36529,\"ctl\":39.2,\"atl\":47.4,\"rampRate\":2.1}")
        );

        IntervalsCalendarRangeBundle calMock = new IntervalsCalendarRangeBundle(
                true, null, "Asia/Hong_Kong", "2026-12-28",
                monthWellness, monthActs, historyActs
        );

        when(intervalsApiClient.fetchCalendarRange(
                eq("test-iv-key"), any(), any(), eq(true), any()))
                .thenReturn(calMock);
        when(garminApiClient.fetchActivitiesInRange(eq("test-gm-key"), anyString(), anyString()))
                .thenReturn(garminMonthActs);

        // Missing keys returns needs_keys=true
        mockMvc.perform(get("/api/v1/training/calendar"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.needs_keys").value(true));

        // Normal mode returns 2 years (2026, 2025), accurate monthly distances, Garmin barometric elevation (94m vs DEM 479m), and calendar weeks
        mockMvc.perform(get("/api/v1/training/calendar")
                        .param("year", "2026")
                        .param("month", "12")
                        .header("X-Intervals-Api-Key", "test-iv-key")
                        .header("X-Garmin-Api-Key", "test-gm-key"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.intervals_ok").value(true))
                .andExpect(jsonPath("$.available_years[0]").value(2026))
                .andExpect(jsonPath("$.available_years[1]").value(2025))
                .andExpect(jsonPath("$.years[0].run_km").value(7.4))
                .andExpect(jsonPath("$.years[0].swim_km").value(1.4))
                .andExpect(jsonPath("$.years[0].trail_run_km").value(5.6))
                .andExpect(jsonPath("$.years[0].bike_km").value(62.5))
                .andExpect(jsonPath("$.years[0].months[11].run_km").value(7.4))
                .andExpect(jsonPath("$.years[0].months[11].swim_km").value(1.4))
                .andExpect(jsonPath("$.years[0].months[11].trail_run_km").value(5.6))
                .andExpect(jsonPath("$.years[0].months[11].total_elevation_m").value(514))
                .andExpect(jsonPath("$.years[0].months[10].bike_km").value(62.5))
                .andExpect(jsonPath("$.calendar.year").value(2026))
                .andExpect(jsonPath("$.calendar.month").value(12))
                .andExpect(jsonPath("$.calendar.weeks[3].week_number").value(52))
                .andExpect(jsonPath("$.calendar.weeks[3].total_load").value(106))
                .andExpect(jsonPath("$.calendar.weeks[3].total_elevation_m").value(514))
                .andExpect(jsonPath("$.calendar.weeks[3].days[0].activities[0].name").value("香港 跑步"))
                .andExpect(jsonPath("$.calendar.weeks[3].days[0].activities[0].elev_gain_m").value(94))
                .andExpect(jsonPath("$.calendar.weeks[3].days[0].activities[0].garmin_elev_m").value(94))
                .andExpect(jsonPath("$.calendar.weeks[3].days[0].activities[0].intervals_elev_m").value(479))
                .andExpect(jsonPath("$.calendar.weeks[3].days[0].activities[0].elev_source").value("garmin"))
                .andExpect(jsonPath("$.calendar.weeks[3].days[2].activities[0].pace_or_speed").value("3:13/100m"));

        // Anonymous mode redacts activity names and body weight
        mockMvc.perform(get("/api/v1/training/calendar")
                        .param("year", "2026")
                        .param("month", "12")
                        .param("anon", "true")
                        .header("X-Intervals-Api-Key", "test-iv-key"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.calendar.weeks[3].days[0].activities[0].name").value("跑步訓練"))
                .andExpect(jsonPath("$.calendar.weeks[3].days[0].wellness.weight_kg").doesNotExist());
    }
}
