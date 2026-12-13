using System;
using System.Collections.Generic;

namespace RapporteurDos
{
    public enum AttendanceStatus
    {
        Present = 0,
        PresentAndVoting = 1,
        Absent = 2
    }

    public enum VoteChoice
    {
        None = 0,
        For = 1,
        ForWithRights = 2,
        Against = 3,
        AgainstWithRights = 4,
        Abstain = 5,
        AbstainWithRights = 6,
        Pass = 7
    }

    public enum SpeakerStance
    {
        For = 0,
        Against = 1,
        To = 2
    }

    public enum DosTab
    {
        RollCall = 0,
        Resolution = 1,
        Amendment = 2,
        GeneralSpeakers = 3,
        Motions = 4
    }

    public enum DosTheme
    {
        UnObsidian = 0,
        ClassicDosBlue = 1
    }

    public enum MotionType
    {
        ModeratedCaucus = 0,
        UnmoderatedCaucus = 1,
        ClosureOfDebate = 2,
        MoveToVoting = 3,
        TableDebate = 4,
        SetSpeakerTime = 5,
        Custom = 6
    }

    public enum MotionStatus
    {
        Pending = 0,
        Passed = 1,
        Failed = 2
    }

    public enum ProjectorScene
    {
        Follow = 0,
        Voting = 1,
        Resolution = 2,
        Amendment = 3,
        GeneralSpeakers = 4,
        Motions = 5,
        Hold = 6
    }

    public class Delegation
    {
        public string Id { get; set; }
        public string Name { get; set; }
        public AttendanceStatus Attendance { get; set; }
        public VoteChoice Vote { get; set; }
        public bool IsP5 { get; set; }

        public Delegation()
        {
            Id = "";
            Name = "";
        }
    }

    public class SpeakerEntry
    {
        public string Id { get; set; }
        public string DelegationName { get; set; }

        public SpeakerEntry()
        {
            Id = "";
            DelegationName = "";
        }
    }

    public class ActiveStanceSpeaker
    {
        public string DelegationName { get; set; }
        public SpeakerStance Stance { get; set; }
        public int PoisUsed { get; set; }
    }

    public class StanceSpokenEntry
    {
        public string DelegationName { get; set; }
        public SpeakerStance Stance { get; set; }
        public string YieldNote { get; set; }
    }

    public class StanceListState
    {
        public string Title { get; set; }
        public int Poi { get; set; }
        public int SpeakerTimeSeconds { get; set; }
        public List<SpeakerEntry> ForList { get; set; }
        public List<SpeakerEntry> AgainstList { get; set; }
        public List<SpeakerEntry> ToList { get; set; }
        public List<StanceSpokenEntry> SpokenHistory { get; set; }
        public ActiveStanceSpeaker ActiveSpeaker { get; set; }
        public SpeakerStance NextRotationStance { get; set; }

        public StanceListState()
        {
            Title = "Speakers List";
            ForList = new List<SpeakerEntry>();
            AgainstList = new List<SpeakerEntry>();
            ToList = new List<SpeakerEntry>();
            SpokenHistory = new List<StanceSpokenEntry>();
            NextRotationStance = SpeakerStance.For;
        }
    }

    public class ActiveGslSpeaker
    {
        public string DelegationName { get; set; }
        public int PoisUsed { get; set; }
    }

    public class GslState
    {
        public string Title { get; set; }
        public int Poi { get; set; }
        public int SpeakerTimeSeconds { get; set; }
        public List<SpeakerEntry> Queue { get; set; }
        public List<string> SpokenHistory { get; set; }
        public ActiveGslSpeaker ActiveSpeaker { get; set; }

        public GslState()
        {
            Title = "General Speaker's List";
            Queue = new List<SpeakerEntry>();
            SpokenHistory = new List<string>();
        }
    }

    public class MotionItem
    {
        public string Id { get; set; }
        public MotionType Type { get; set; }
        public string Proposer { get; set; }
        public string Topic { get; set; }
        public int TotalSeconds { get; set; }
        public int SpeakingSeconds { get; set; }
        public int CustomDisruptiveness { get; set; }
        public MotionStatus Status { get; set; }
        public long CreatedOrder { get; set; }
    }

    public class VoteRecord
    {
        public string Title { get; set; }
        public bool ImportantQuestion { get; set; }
        public int RequiredToPass { get; set; }
        public int TotalPresent { get; set; }
        public int TotalFor { get; set; }
        public int TotalAgainst { get; set; }
        public int TotalAbstain { get; set; }
        public bool Passed { get; set; }
        public bool Vetoed { get; set; }
    }

    public class ProjectorDosConfig
    {
        public ProjectorScene Scene { get; set; }
        public bool Frozen { get; set; }
        public bool HoldScreen { get; set; }
        public bool ShowHeader { get; set; }
        public bool ShowQuorum { get; set; }
        public bool ShowBigTimer { get; set; }
        public bool ShowQueues { get; set; }
        public bool ShowVotes { get; set; }
        public bool ShowIndividualVotes { get; set; }
        public string BannerText { get; set; }
        public string HoldTitle { get; set; }
        public string HoldSubtitle { get; set; }

        public ProjectorDosConfig()
        {
            Scene = ProjectorScene.Follow;
            ShowHeader = true;
            ShowQuorum = true;
            ShowBigTimer = true;
            ShowQueues = true;
            ShowVotes = true;
            ShowIndividualVotes = false;
            BannerText = "";
            HoldTitle = "COMMITTEE IN RECESS";
            HoldSubtitle = "Please stand by for the Chair to resume session.";
        }
    }

    public class LiveTimerDto
    {
        public DosTab ActiveTab { get; set; }
        public string SpeakerName { get; set; }
        public string SpeakerStanceLabel { get; set; }
        public int SpeakerRemaining { get; set; }
        public int SpeakerDuration { get; set; }
        public bool SpeakerRunning { get; set; }
        public int PoisUsed { get; set; }
        public int MaxPois { get; set; }

        public bool HasActiveCaucus { get; set; }
        public string CaucusTopic { get; set; }
        public string CaucusProposer { get; set; }
        public MotionType CaucusType { get; set; }
        public int CaucusRemaining { get; set; }
        public bool CaucusRunning { get; set; }
        public int CaucusSpeakerRemaining { get; set; }
        public bool CaucusSpeakerRunning { get; set; }
    }

    public class MinuteEntry
    {
        public string Timestamp { get; set; }
        public string Category { get; set; }
        public string Detail { get; set; }

        public MinuteEntry()
        {
            Timestamp = "";
            Category = "";
            Detail = "";
        }
    }

    public class CommitteeDosState
    {
        public string CommitteeName { get; set; }
        public string SessionLabel { get; set; }
        public bool ImportantQuestion { get; set; }
        public int RollCallPoi { get; set; }
        public int RollCallSpeakerTimeSeconds { get; set; }
        public bool EnforcePvNoAbstain { get; set; }
        public bool EnableP5Veto { get; set; }
        public bool SoundEnabled { get; set; }
        public DosTheme Theme { get; set; }
        public List<Delegation> Delegations { get; set; }
        public StanceListState ResolutionList { get; set; }
        public StanceListState AmendmentList { get; set; }
        public GslState GeneralSpeakersList { get; set; }
        public List<MotionItem> Motions { get; set; }
        public List<VoteRecord> VoteHistory { get; set; }
        public List<MinuteEntry> SessionMinutes { get; set; }
        public ProjectorDosConfig Projector { get; set; }
        public LiveTimerDto Live { get; set; }

        public CommitteeDosState()
        {
            CommitteeName = "Untitled Committee";
            SessionLabel = "Blank Session";
            EnforcePvNoAbstain = true;
            SoundEnabled = true;
            Theme = DosTheme.UnObsidian;
            Delegations = new List<Delegation>();
            ResolutionList = new StanceListState();
            AmendmentList = new StanceListState();
            GeneralSpeakersList = new GslState();
            Motions = new List<MotionItem>();
            VoteHistory = new List<VoteRecord>();
            SessionMinutes = new List<MinuteEntry>();
            Projector = new ProjectorDosConfig();
            Live = new LiveTimerDto();
        }
    }
}
