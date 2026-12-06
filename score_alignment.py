"""Score word-start timings against the Apple/Parakeet consensus.

For each recording it compares word starts from up to three timings of the same
word list (whisper's own, the CTC aligner's "aligned", and optionally MFA's)
with the mean of Apple's and Parakeet's word starts where those two agree
within 0.25 s. It prints signed and absolute error medians, p90 and the share
of words off by >0.25 / >0.5 / >1 s, the "no length" rate (word shorter than
20 ms), the rate of word middles inside a silence of >= 0.3 s, the aligner's
score summary, and clusters of words >1 s off.

    python score_alignment.py [<recording: ioh|aiw> [<alignment.json> [<mfa.json|->]]]

With no arguments both recordings are scored from the saved baselines in
projects/*/work/transcripts/*/alignment-trial/. Give an alignment file (the
forced_align.py output) to score fresh output; the MFA file defaults to the
saved one, and "-" skips the "mfa" row. A missing MFA file also skips it.
"""
import bisect, json, os, re, sqlite3, statistics, sys, difflib
FILL={"um","umm","uh","uhm","er","ah","hmm","mm"}
n=lambda w: re.sub(r"[^a-z0-9']","",w.lower())
P=os.path.join(os.path.dirname(os.path.abspath(__file__)),"projects")
IOH=f"{P}/ioh-3/work/transcripts/ioh"
AIW=f"{P}/aiw/work/transcripts/aiw"
def split(ws): return [(n(p),a,b) for w,a,b in ws for p in w.split() if n(p)]
def load_op(path): return split([tuple(w[:3]) for w in json.load(open(path))["words"]])

# per recording: (alignment, mfa, folder of opinion-apple/parakeet.json, silences, studio.db or None)
RECORDINGS={
    "ioh": (f"{IOH}/alignment-trial/ioh-fa.json", f"{IOH}/alignment-trial/ioh-mfa-short.json", IOH, f"{IOH}/alignment-trial/ioh-silences.json", None),
    "aiw": (f"{AIW}/alignment-trial/aiw-fa.json", f"{AIW}/alignment-trial/aiw-mfa-short.json", f"{AIW}/alignment-trial", f"{AIW}/silences.json", f"{P}/aiw/studio.db"),
}

def score(name, fa_path, mfa_path, opdir, silp, edges_db):
    d=json.load(open(fa_path))["words"]
    # same word list, two timings: whisper's and the aligner's
    E={"whisper": split([(w[1],w[5],w[6]) for w in d]), "aligned": split([(w[1],w[2],w[3]) for w in d])}
    if mfa_path and os.path.exists(mfa_path):
        mf={w[0]:w for w in json.load(open(mfa_path))["words"]}
        E["mfa"]=split([(w[1],mf[w[0]][2],mf[w[0]][3]) for w in d])
    owner=[]  # split position -> db word id
    for w in d:
        owner += [w[0]]*sum(1 for p in w[1].split() if n(p))
    ap, pa = load_op(f"{opdir}/opinion-apple.json"), load_op(f"{opdir}/opinion-parakeet.json")
    sil=[(a,b) for a,b in json.load(open(silp)) if b-a>=0.3]; ss=[a for a,_ in sil]
    def insil(t):
        j=bisect.bisect_right(ss,t)-1; return j>=0 and sil[j][0]+.05<t<sil[j][1]-.05
    def match(x,y):
        a=[(i,t) for i,t in enumerate(x) if t[0] not in FILL]; b=[(j,t) for j,t in enumerate(y) if t[0] not in FILL]
        sm=difflib.SequenceMatcher(None,[t[0] for _,t in a],[t[0] for _,t in b],autojunk=False)
        return {a[i1+k][0]:b[j1+k][0] for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag=="equal" for k in range(i2-i1)}
    ma, mp = match(E["whisper"], ap), match(E["whisper"], pa)
    cons={}
    for i,j in ma.items():
        k=mp.get(i)
        if k is not None and abs(ap[j][1]-pa[k][1])<=.25: cons[i]=(ap[j][1]+pa[k][1])/2
    print(f"\n## {name}  ({len(d)} words; consensus on {len(cons)})")
    print("timing | signed median | |err| median | p90 | >0.25 s | >0.5 s | >1 s | no length | middle in silence")
    for k in E:
        ws=E[k]; err=[ws[i][1]-c for i,c in cons.items()]; ab=sorted(abs(e) for e in err)
        z=sum(b-a<.02 for _,a,b in ws)/len(ws); q=sum(insil((a+b)/2) for _,a,b in ws)/len(ws)
        print(f"{k} | {statistics.median(err):+.3f} | {statistics.median(ab):.3f} | {ab[int(.9*len(ab))]:.3f} | {sum(e>.25 for e in ab)/len(ab):.1%} | {sum(e>.5 for e in ab)/len(ab):.1%} | {sum(e>1 for e in ab)/len(ab):.1%} | {z:.1%} | {q:.1%}")
    sc=[w[4] for w in d if w[4] is not None]
    print(f"aligner scores: words {len(sc)}, below -1.5: {sum(s<-1.5 for s in sc)} ({sum(s<-1.5 for s in sc)/len(sc):.1%}), below -3: {sum(s<-3 for s in sc)}; untimed (no letters): {sum(w[4] is None for w in d)}")
    # where does the aligner still disagree with consensus by >1 s? cluster them
    bad=sorted(cons[i] for i in cons if abs(E['aligned'][i][1]-cons[i])>1)
    runs=[]
    for t in bad:
        if runs and t-runs[-1][1]<10: runs[-1][1]=t; runs[-1][2]+=1
        else: runs.append([t,t,1])
    print("aligned >1 s off, clustered (start-end s, words):", [(round(a),round(b),c) for a,b,c in runs][:15])
    if edges_db:
        db=sqlite3.connect(f"file:{edges_db}?mode=ro",uri=True)
        ids=dict(db.execute("select i,id from words where source='aiw.mp4'"))
        pos={}
        for p,wid in enumerate(owner): pos.setdefault(wid,p)
        for k in E:
            dd=[E[k][pos[ids[i]]][1]-t for i,t in db.execute("select i,t from word_edges where source='aiw.mp4'") if ids.get(i) in pos]
            ab=[abs(x) for x in dd]
            print(f"CTC cut points (same model as aligner: not independent) {k}: median {statistics.median(dd):+.3f}, |…| median {statistics.median(ab):.3f}, >0.5 s {sum(x>.5 for x in ab)/len(ab):.1%}")

def main(argv):
    names=[argv[0]] if argv else list(RECORDINGS)
    if names[0] not in RECORDINGS: sys.exit(f"unknown recording {names[0]!r}; use ioh or aiw\n{__doc__}")
    for name in names:
        fa, mfa, opdir, silp, db = RECORDINGS[name]
        if len(argv)>1: fa=argv[1]
        if len(argv)>2: mfa=None if argv[2]=="-" else argv[2]
        score(name, fa, mfa, opdir, silp, db)

if __name__=="__main__": main(sys.argv[1:])
