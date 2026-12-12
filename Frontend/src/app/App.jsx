import "./App.css"
import { Editor } from "@monaco-editor/react"
import { useRef, useMemo, useState, useEffect } from "react"
import { MonacoBinding } from "y-monaco"
import * as Y from "yjs"
import { SocketIOProvider } from "y-socket.io"

function App() {

  const editorRef = useRef(null)
  const cleanupRef = useRef(null)

  const [username, setUsername] = useState(() => {
    return new URLSearchParams(window.location.search)
      .get("username") || ""
  })

  const [users, setUsers] = useState([])

  const ydoc = useMemo(() => new Y.Doc(), [])
  const yText = useMemo(() => ydoc.getText("monaco"), [ydoc])

  // Mount collaborative editor
  const handleMount = (editor) => {

    cleanupRef.current?.()

    editorRef.current = editor

    const provider = new SocketIOProvider(
      "http://localhost:3000",
      "monaco",
      ydoc,
      { autoConnect: true }
    )

    // Update connected users
    const updateUsers = () => {
      const states = Array.from(
        provider.awareness.getStates().entries()
      )

      const connectedUsers = states
        .filter(([clientId, state]) => state.user?.name)
        .map(([clientId, state]) => ({
          id: clientId,
          name: state.user.name,
          isCurrentUser: clientId === ydoc.clientID
        }))

      setUsers(connectedUsers)
    }

    // Listen for awareness changes
    provider.awareness.on("change", updateUsers)

    // Register current user
    provider.awareness.setLocalStateField("user", {
      name: username
    })

    updateUsers()

    // Bind Monaco with Yjs
    const monacoBinding = new MonacoBinding(
      yText,
      editor.getModel(),
      new Set([editor]),
      provider.awareness
    )

    // Remove presence when leaving the page
    const handleBeforeUnload = () => {
      provider.awareness.setLocalState(null)
    }

    window.addEventListener(
      "beforeunload",
      handleBeforeUnload
    )

    // Store cleanup function
    cleanupRef.current = () => {

      provider.awareness.off("change", updateUsers)

      provider.awareness.setLocalState(null)

      monacoBinding.destroy()

      provider.destroy()

      window.removeEventListener(
        "beforeunload",
        handleBeforeUnload
      )

      cleanupRef.current = null
    }
  }

  // Cleanup when component unmounts
  useEffect(() => {
    return () => {
      cleanupRef.current?.()
    }
  }, [])

  // Handle joining
  const handleJoin = (e) => {

    e.preventDefault()

    const name = e.currentTarget.elements.username.value.trim()

    if (!name) return

    setUsername(name)

    window.history.pushState(
      {},
      "",
      "?username=" + encodeURIComponent(name)
    )
  }

  // Join screen
  if (!username) {
    return (
      <main className="h-screen w-full bg-gray-950 flex items-center justify-center p-4">

        <form
          className="flex flex-col gap-4"
          onSubmit={handleJoin}
        >

          <h1 className="text-3xl font-bold text-white text-center">
            Join Workspace
          </h1>

          <p className="text-gray-400 text-sm text-center">
            Enter your username to start coding together.
          </p>

          <input
            type="text"
            placeholder="Enter your username"
            className="p-3 rounded-lg bg-gray-800 text-white outline-none"
            name="username"
            required
          />

          <button
            type="submit"
            className="p-3 rounded-lg bg-amber-50 text-gray-950 font-bold"
          >
            Join
          </button>

        </form>

      </main>
    )
  }

  // Collaborative workspace
  return (
    <main className="h-screen w-full bg-gray-950 flex gap-2 p-2">

      {/* Sidebar */}
      <aside className="h-full w-1/4 bg-neutral-900 rounded-lg p-4 flex flex-col border border-neutral-800">

        <h1 className="text-white text-2xl font-bold">
          Workspace
        </h1>

        <p className="text-neutral-400 text-sm mt-1">
          Collaborative Code Editor
        </p>

        <hr className="border-neutral-800 my-5" />

        {/* Online user count */}
        <div className="flex items-center justify-between mb-4">

          <h2 className="text-white font-semibold">
            Online Users
          </h2>

          <span className="bg-green-500/10 text-green-400 px-3 py-1 rounded-full text-sm">
            {users.length} Online
          </span>

        </div>

        {/* Connected users */}
        <div className="flex flex-col gap-2 overflow-y-auto">

          {users.map((user) => (

            <div
              key={user.id}
              className="flex items-center gap-3 bg-neutral-800 rounded-lg p-3"
            >

              {/* Avatar */}
              <div className="w-10 h-10 shrink-0 rounded-full bg-amber-100 text-neutral-950 font-bold flex items-center justify-center">

                {user.name.charAt(0).toUpperCase()}

              </div>

              {/* Username */}
              <div className="flex-1 min-w-0">

                <p className="text-white font-medium truncate">

                  {user.name}

                  {user.isCurrentUser && (
                    <span className="text-neutral-400 text-xs ml-2">
                      (You)
                    </span>
                  )}

                </p>

                <p className="text-neutral-400 text-xs">
                  Connected
                </p>

              </div>

              {/* Online indicator */}
              <div className="w-2.5 h-2.5 shrink-0 bg-green-500 rounded-full" />

            </div>

          ))}

        </div>

      </aside>

      {/* Code Editor */}
      <section className="h-full w-3/4 min-w-0 bg-neutral-800 rounded-lg overflow-hidden">

        <Editor
          height="100%"
          defaultLanguage="javascript"
          defaultValue=""
          theme="vs-dark"
          onMount={handleMount}
          options={{
            fontSize: 15,
            minimap: { enabled: false },
            automaticLayout: true,
            padding: { top: 15 }
          }}
        />

      </section>

    </main>
  )
}

export default App